import type { Game } from '../core/Game';
import type { Actor, DialogueLine, DirectionRecord, MealPhase, Point, RuntimeScript, ScriptAction, ScriptDirectionBeat, ScriptSection, StoryScript } from '../core/types';
import { face, followPath } from '../actors/Actor';
import { cueSupporting, setSupportingSpeaker, supportingCueStatus } from '../actors/SupportingCharacters';
import { routePoint } from '../activities/settings';
import { READING_BENCH } from '../actors/ReadingAppearance';
import { startWaterRide } from './StageDirections';

type PendingDirection =
    | { kind: 'pause'; remainingMs: number; clearIcecream?: boolean; bagsDrop?: boolean }
    | { kind: 'timelapse'; elapsedMs: number }
    | { kind: 'reading'; elapsedMs: number }
    | { kind: 'seating' }
    | { kind: 'motion'; actor: Actor['id']; resumeSameBeat?: boolean; reading?: boolean; benchCall?: boolean; companionWalk?: boolean; cueAfter?: string; cueActor?: string };

interface Playback {
    section: ScriptSection | null;
    beatIndex: number;
    pending: PendingDirection | null;
    directions: DirectionRecord[];
    lastClockMs: number;
    nextActivity: 'platformer' | 'canoe' | 'surf' | 'windsurf' | null;
    canoeProgress: number;
    canoeBurstMs: number;
}

/** One ordered source timeline per active scene. The source document owns all
 * story words; this small adapter owns input, staging and existing physical hooks.
 * WeakMap state keeps independent Game sessions isolated from the scene registry. */
export class ScriptedStory implements StoryScript {
    private readonly sessions = new WeakMap<Game, Playback>();

    constructor(readonly source: RuntimeScript, readonly sourceHash: string, private readonly sectionOrder = source.sections.map(section => section.id)) {}

    private state(game: Game): Playback {
        let state = this.sessions.get(game);
        if (!state) {
            state = { section: null, beatIndex: 0, pending: null, directions: [],
                lastClockMs: game.currentTimeMs, nextActivity: null, canoeProgress: 0, canoeBurstMs: 0 };
            this.sessions.set(game, state);
        }
        return state;
    }

    load(game: Game): void {
        this.sessions.delete(game);
        this.state(game);
        // Restore only lasting story staging, without replaying speech.
        for (const section of this.source.sections.filter(section => this.completed(game, section))) {
            for (const beat of section.beats) {
                if (beat.type !== 'direction') continue;
                if (beat.action === 'sit-beers') game.scriptPresentation.beers = true;
                if (beat.action === 'supporting' && beat.action_options?.cue === 'arrival-bags') {
                    game.scriptPresentation.bags = true;
                    game.scriptPresentation.bagsProgress = 1;
                    cueSupporting(game.supporting, 'bags-down', 'enrico');
                    game.supporting.arrivalVisible = false;
                }
            }
        }
        if (game.content.activity === 'seated-meal' || game.content.activity === 'canoe') {
            for (const actor of game.actors) { actor.pose = 'sit'; actor.moving = false; }
        }
        game.markScriptChanged();
    }

    synchronizeClock(game: Game): void { this.state(game).lastClockMs = game.currentTimeMs; }

    private completed(game: Game, section: ScriptSection): boolean {
        return game.progress.scenes[this.source.runtime_id]?.scriptSections?.includes(section.id) === true;
    }

    private available(game: Game, section: ScriptSection): boolean {
        if (!game.scriptSectionAvailable(section.id)) return false;
        if (section.optional || this.completed(game, section)) return true;
        const index = this.sectionOrder.indexOf(section.id);
        return this.sectionOrder.slice(0, index).map(id => this.source.sections.find(section => section.id === id)!)
            .filter(previous => !previous.optional && game.scriptSectionAvailable(previous.id))
            .every(previous => this.completed(game, previous));
    }

    enabled(game: Game, id: string): boolean {
        if (game.state.mode !== 'world' || this.state(game).section) return false;
        const interaction = game.location.interactions.find(item => item.id === id);
        if (!interaction) return false;
        if (game.content.activity === 'coast') {
            if (game.coast.phase !== 'beach') return false;
        }
        if (interaction.action === 'travel') return true;
        return this.source.sections.some(section => section.interactions.includes(id) && this.available(game, section)
            && !(['wip', 'tbd'].includes(section.review_status ?? '') && section.beats.every(beat => beat.type === 'direction'))
            && !section.beats.some(beat => beat.type === 'direction' && beat.action === 'memory-photo'
                && beat.action_options?.photo_status === 'awaiting_author_photo'));
    }

    interact(game: Game, id: string): void {
        if (!this.enabled(game, id)) return;
        const interaction = game.location.interactions.find(item => item.id === id)!;
        if (interaction.action === 'travel' && interaction.target) { game.travel(interaction.target); return; }
        const section = this.source.sections.find(item => item.interactions.includes(id));
        if (section) this.begin(game, section.id);
    }

    begin(game: Game, id: string): void {
        if (game.state.mode !== 'world' || this.state(game).section) return;
        const section = this.source.sections.find(item => item.id === id || item.interactions.includes(id));
        if (!section || !this.available(game, section)) return;
        const state = this.state(game);
        // A source-directed canoe vignette owns its craft. An unfinished
        // optional timing run must not keep a hidden contact to resume later.
        if (game.content.activity === 'canoe' && game.timing) game.clearActivity();
        game.stopReading();
        game.stop();
        game.pauseActivity();
        state.section = section;
        state.beatIndex = 0;
        state.pending = null;
        state.nextActivity = null;
        state.lastClockMs = game.currentTimeMs;
        game.state.sequence = section.id;
        game.state.lineIndex = 0;
        game.state.revealed = 0;
        game.state.mode = 'dialogue';
        if (!(game.location.id === 'vonder-apartment' && section.id === 'games') && game.prepareConversationSpace()) {
            state.pending = { kind: 'motion', actor: game.state.companion.id, resumeSameBeat: true };
            game.markScriptChanged();
            return;
        }
        this.seek(game);
    }

    currentLine(game: Game): DialogueLine | undefined {
        const state = this.state(game);
        const beat = state.section?.beats[state.beatIndex];
        return beat?.type === 'dialogue' && !state.pending ? beat : undefined;
    }

    scriptAction(game: Game): ScriptAction | null {
        return null;
    }

    advance(game: Game): void {
        const state = this.state(game);
        if (!state.section || game.state.mode !== 'dialogue') return;
        if (state.pending) return;
        const line = this.currentLine(game);
        if (!line) return;
        const length = Array.from(line.text).length;
        if (game.state.revealed < length) { game.state.revealed = length; return; }
        state.beatIndex++;
        this.seek(game);
    }

    private seek(game: Game): void {
        const state = this.state(game);
        const section = state.section;
        if (!section) return;
        game.markScriptChanged();
        while (state.beatIndex < section.beats.length) {
            const beat = section.beats[state.beatIndex];
            if (beat.type === 'dialogue') {
                setSupportingSpeaker(game.supporting, beat.speaker);
                if (beat.stage?.cue) cueSupporting(game.supporting, beat.stage.cue, beat.stage.actor, beat.stage.duration_ms);
                if (beat.stage?.meal) this.meal(game, beat.stage.meal, beat.stage.actor ?? beat.speaker.toLowerCase(), beat.stage.duration_ms ?? 1500);
                game.state.mode = 'dialogue';
                game.state.lineIndex = section.beats.slice(0, state.beatIndex).filter(item => item.type === 'dialogue').length;
                game.state.revealed = 0;
                game.onAnnounce(`${beat.speaker}: ${beat.text}`);
                return;
            }
            const result = this.direction(game, beat);
            const record: DirectionRecord = { sectionId: section.id, beatIndex: state.beatIndex,
                text: beat.text, action: beat.action ?? 'gap',
                status: beat.action_options?.preserved_gap === true ? 'preserved-gap' : result.status,
                detail: result.detail ?? (typeof beat.action_options?.detail === 'string' ? beat.action_options.detail : undefined) };
            const previous = state.directions.findIndex(item => item.sectionId === section.id && item.beatIndex === state.beatIndex);
            if (previous >= 0) state.directions[previous] = record; else state.directions.push(record);
            state.pending = result.pending ?? null;
            game.markScriptChanged();
            if (state.pending) return;
            state.beatIndex++;
        }
        this.finish(game, section);
    }

    private meal(game: Game, phase: MealPhase, speaker: string, durationMs: number): void {
        game.scriptPresentation.meal = { phase, speaker, elapsedMs: 0, durationMs };
        game.markScriptChanged();
    }

    private actor(game: Game, who: Actor['id']): Actor {
        return game.state.player.id === who ? game.state.player : game.state.companion;
    }

    private approach(game: Game, who: Actor['id'], target: Point): void {
        const actor = this.actor(game, who);
        actor.path = game.nav.path(actor, game.nav.nearest(target));
        actor.pose = actor.path.length ? 'walk' : 'idle';
        actor.speed = 154;
    }

    private direction(game: Game, beat: ScriptDirectionBeat): { status: DirectionRecord['status']; detail?: string; pending?: PendingDirection } {
        const state = this.state(game);
        const milliseconds = Math.max(100, Math.min(3000, Number(beat.action_options?.duration_ms ?? 600)));
        switch (beat.action) {
            case 'scenery': return { status: 'enacted', detail: game.location.id === 'vonder-apartment' && state.section?.id === 'games'
                ? 'Both complete gaming poses occupy registered blue-sofa contacts; hands and naturally held controllers belong to their illustrations. The TV is lit, and world feet remain safely on the floor.'
                : 'The existing approved setting supplies this ambient staging.' };
            case 'story-pause': return { status: 'preserved-gap', detail: 'WIP departure writing remains unspoken and does not block travel.' };
            case 'memory-photo': return { status: 'preserved-gap', detail: 'The author photograph is pending. No substitute photograph or memory ID is created.' };
            case 'face-companion':
                if (game.content.companion) { face(game.state.player, game.state.companion); face(game.state.companion, game.state.player); }
                return { status: 'enacted' };
            case 'sit-beers':
                if (game.location.id !== 'modena-2019') break;
                game.scriptPresentation.beers = true;
                game.seat();
                return { status: 'enacted', pending: { kind: 'seating' } };
            case 'pause': return { status: 'enacted', pending: { kind: 'pause', remainingMs: milliseconds } };
            case 'phone':
                game.scriptPresentation.phone = true;
                if (game.location.id === 'osaka-sushi') {
                    if (beat.action_options?.cue === 'phone-typing-and-sushi-steal') {
                        game.scriptPresentation.sushiSteal = { elapsedMs: 0, durationMs: 2400 };
                        this.meal(game, 'phone-use', 'natsumi', 2400);
                        return { status: 'enacted', pending: { kind: 'pause', remainingMs: 2400 } };
                    }
                    this.meal(game, 'phone-pass', 'nur', milliseconds);
                    return { status: 'enacted', pending: { kind: 'pause', remainingMs: milliseconds } };
                }
                if (game.location.id === 'windsor-long-walk') {
                    this.approach(game, 'enrico', READING_BENCH.approach);
                    return { status: 'enacted', pending: { kind: 'motion', actor: 'enrico', benchCall: true } };
                }
                return { status: 'preserved-gap', detail: 'The exact phone-vibration direction is retained; this setting has no visible handset or vibration staging.' };
            case 'facepalm': return { status: 'preserved-gap', detail: 'Nur remains on the telephone; a dedicated facepalm portrait is awaiting artwork.' };
            case 'care':
                game.scriptPresentation.phone = false;
                game.activity.care = 6;
                game.activity.nextCare = game.state.elapsed + 24;
                this.meal(game, 'care', 'natsumi', 1500);
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 450 } };
            case 'meal':
                this.meal(game, 'look', '', 1400);
                return { status: 'enacted' };
            case 'supporting': {
                const cue = String(beat.action_options?.cue ?? '');
                const actor = typeof beat.action_options?.actor === 'string' ? beat.action_options.actor : undefined;
                if (cue === 'eggs-off-heat') {
                    game.supporting.tableSeated = false;
                    this.approach(game, 'enrico', { x: 290, y: 680 });
                    return { ...supportingCueStatus(game.supporting, cue), pending: { kind: 'motion', actor: 'enrico', cueAfter: cue, cueActor: actor } };
                }
                cueSupporting(game.supporting, cue, actor, milliseconds);
                if (cue === 'arrival-bags') {
                    game.scriptPresentation.bags = true;
                    game.scriptPresentation.bagsProgress = 0;
                    return { ...supportingCueStatus(game.supporting, cue), pending: { kind: 'pause', remainingMs: 900, bagsDrop: true } };
                }
                const result = supportingCueStatus(game.supporting, cue);
                return beat.action_options?.wait === true
                    ? { ...result, pending: { kind: 'pause', remainingMs: milliseconds } }
                    : result;
            }
            case 'canoe':
                game.scriptPresentation.scriptedPaddling = true;
                state.canoeProgress = 0;
                return { status: 'enacted' };
            case 'wasp':
                game.activity.bees = 8;
                game.activity.beeTriggered = true;
                return { status: 'enacted' };
            case 'canoe-minigame': state.nextActivity = 'canoe'; return { status: 'enacted' };
            case 'tv-coop': state.nextActivity = 'platformer'; return { status: 'enacted' };
            case 'surf': state.nextActivity = 'surf'; return { status: 'enacted' };
            case 'windsurf': state.nextActivity = 'windsurf'; return { status: 'enacted' };
            case 'timelapse':
                game.supporting.tableSeated = false;
                game.supporting.arrivalVisible = false;
                game.scriptPresentation.timelapse = { frame: 0, elapsedMs: 0, durationMs: 6600, active: true };
                return { status: 'enacted', pending: { kind: 'timelapse', elapsedMs: 0 } };
            case 'icecream':
                game.scriptPresentation.icecream = true;
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 800, clearIcecream: true } };
            case 'bench-read':
                if (game.location.id !== 'windsor-long-walk') break;
                this.approach(game, 'enrico', READING_BENCH.approach);
                return { status: 'enacted', pending: { kind: 'motion', actor: 'enrico', reading: true } };
            case 'gesture':
                if (game.location.id === 'turin-apartment' && beat.action_options?.actor === 'enrico') {
                    this.approach(game, 'enrico', { x: 420, y: 700 });
                    return { status: 'enacted', pending: { kind: 'motion', actor: 'enrico' } };
                }
                game.state.player.direction = 'right';
                if (game.content.companion) game.state.companion.direction = 'right';
                return { status: 'preserved-gap', detail: 'Actors face the indicated direction; a dedicated pointing pose is not available.' };
            case 'walk-companion': {
                for (const actor of game.actors) this.approach(game, actor.id, { x: actor.x + 110, y: actor.y });
                return { status: 'enacted', pending: { kind: 'motion', actor: game.state.player.id, companionWalk: true } };
            }
        }
        return { status: 'preserved-gap', detail: String(beat.action_options?.detail ?? 'The exact direction is retained; dedicated staging/art is not available.') };
    }

    private finish(game: Game, section: ScriptSection): void {
        const state = this.state(game);
        game.state.mode = 'world';
        game.state.sequence = '';
        game.state.lineIndex = 0;
        game.state.revealed = 0;
        state.section = null;
        state.pending = null;
        game.scriptPresentation.phone = false;
        game.scriptPresentation.scriptedPaddling = false;
        this.meal(game, 'idle', '', 0);
        cueSupporting(game.supporting, 'section-end');
        // V2's next line is explicitly after they finish. The cone poses are
        // transient staging, never a permanent prop inferred from a save ID.
        if (game.location.id === 'toya-farm') game.scriptPresentation.icecream = false;
        game.state.player.moving = false;
        for (const id of section.interactions) game.state.observations.add(id);
        game.completeScriptSection(section.id);
        if (game.location.id === 'modena-2019') {
            game.state.stage = 'together';
        }
        game.persist();
        game.resumeActivity();
        const nextActivity = state.nextActivity;
        state.nextActivity = null;
        if (nextActivity === 'surf' || nextActivity === 'windsurf') startWaterRide(game, nextActivity);
        else if (nextActivity) game.startActivity(nextActivity);
        game.markScriptChanged();
        game.refreshNearest();
    }

    dialogueEnded(_game: Game, _sequence: string): void { /* Completion is driven by the ordered beat cursor. */ }

    action(game: Game): boolean {
        if (this.state(game).section) return true;
        if (game.content.activity === 'seated-meal' || game.content.activity === 'canoe') {
            const section = this.source.sections.find(item => !item.optional && !this.completed(game, item) && this.available(game, item))
                ?? this.source.sections.find(item => this.available(game, item));
            if (section) this.begin(game, section.id);
            return true;
        }
        return false;
    }

    navigate(game: Game, _point: Point, id?: string): boolean {
        if (game.content.activity === 'canoe' || game.content.activity === 'coast' && game.coast.phase !== 'beach') {
            if (id) this.interact(game, id);
            return true;
        }
        return false;
    }

    update(game: Game, dt: number): boolean {
        const state = this.state(game);
        const deltaMs = Math.max(0, game.currentTimeMs - state.lastClockMs);
        state.lastClockMs = game.currentTimeMs;
        game.activity.care = Math.max(0, game.activity.care - dt);
        game.activity.bees = Math.max(0, game.activity.bees - dt);
        const meal = game.scriptPresentation.meal;
        if (meal.phase !== 'idle') meal.elapsedMs = Math.min(meal.durationMs, meal.elapsedMs + deltaMs);
        const steal = game.scriptPresentation.sushiSteal;
        if (steal) steal.elapsedMs = Math.min(steal.durationMs, steal.elapsedMs + deltaMs);
        if (game.content.activity === 'seated-meal') {
            for (const actor of game.actors) { actor.pose = 'sit'; actor.moving = false; }
        }
        if (game.scriptPresentation.scriptedPaddling && !game.timing) {
            const bursting = state.canoeBurstMs > 0;
            state.canoeProgress = Math.min(bursting ? .35 : .12, state.canoeProgress + dt * (bursting ? .09 : .012));
            Object.assign(game.state.player, game.nav.nearest(routePoint('canoe', state.canoeProgress)));
            game.state.player.pose = 'sit';
            game.state.player.moving = true;
            state.canoeBurstMs = Math.max(0, state.canoeBurstMs - deltaMs);
        }
        if (state.pending?.kind === 'timelapse') {
            state.pending.elapsedMs += deltaMs;
            const lapse = game.scriptPresentation.timelapse!;
            lapse.elapsedMs = state.pending.elapsedMs;
            lapse.frame = Math.min(5, Math.floor(lapse.elapsedMs / 1100));
            if (lapse.elapsedMs >= lapse.durationMs) {
                lapse.active = false; state.pending = null; state.beatIndex++; this.seek(game);
            }
        } else if (state.pending?.kind === 'reading') {
            state.pending.elapsedMs += deltaMs;
            game.scriptPresentation.readingElapsedMs = state.pending.elapsedMs;
            game.scriptPresentation.readingPhase = state.pending.elapsedMs < 700 ? 'opening' : state.pending.elapsedMs < 3900 ? 'reading' : 'closing';
            if (state.pending.elapsedMs >= 4700) {
                // Retain the complete seated, closed-book pose at the bench.
                // Movement/new dialogue uses Game.stopReading to stand safely.
                state.pending = null; state.beatIndex++; this.seek(game);
            }
        } else if (state.pending?.kind === 'pause') {
            state.pending.remainingMs -= deltaMs;
            if (state.pending.bagsDrop) game.scriptPresentation.bagsProgress = Math.min(1, 1 - state.pending.remainingMs / 900);
            if (state.pending.remainingMs <= 0) {
                if (state.pending.clearIcecream) game.scriptPresentation.icecream = false;
                if (state.pending.bagsDrop) cueSupporting(game.supporting, 'bags-down', 'enrico');
                state.pending = null;
                state.beatIndex++;
                this.seek(game);
            }
        } else if (state.pending?.kind === 'motion') {
            const pending = state.pending;
            const actor = this.actor(game, pending.actor);
            if (pending.companionWalk) for (const other of game.actors) if (other !== actor) followPath(other, dt, (point, x, y) => game.nav.slide(point, x, y));
            if (followPath(actor, dt, (point, x, y) => game.nav.slide(point, x, y))) {
                actor.direction = pending.reading || pending.benchCall ? 'right' : 'left';
                actor.pose = pending.reading || pending.benchCall ? 'sit' : 'idle'; actor.moving = false;
                if (pending.reading || pending.benchCall) {
                    game.scriptPresentation.reading = true;
                    game.scriptPresentation.readingPhase = pending.reading ? 'opening' : 'reading';
                    game.scriptPresentation.readingElapsedMs = 0;
                }
                if (pending.reading) { state.pending = { kind: 'reading', elapsedMs: 0 }; return true; }
                if (pending.cueAfter) cueSupporting(game.supporting, pending.cueAfter, pending.cueActor, 2200);
                state.pending = null;
                if (!pending.resumeSameBeat) state.beatIndex++;
                this.seek(game);
            }
        } else if (state.pending?.kind === 'seating' && game.state.stage === 'conversation') {
            state.pending = null;
            state.beatIndex++;
            game.state.mode = 'dialogue';
            this.seek(game);
        }
        if (game.content.activity === 'coast' && game.coast.phase !== 'beach') {
            game.coast.elapsed += dt;
            return true;
        }
        return game.content.activity === 'seated-meal' || game.content.activity === 'canoe';
    }

    snapshot(game: Game) {
        const state = this.state(game);
        const sections = this.source.sections.map(section => ({ id: section.id, title: section.title,
            optional: section.optional, completed: this.completed(game, section), enabled: this.available(game, section),
            interactions: section.interactions.map(id => {
                const item = game.location.interactions.find(interaction => interaction.id === id)!;
                return { id, hit: { ...item.hit }, position: { ...item.position },
                    ...(item.marker ? { marker: { ...item.marker } } : {}), enabled: this.enabled(game, id) };
            }) }));
        return { sourceHash: this.sourceHash, sceneId: this.source.runtime_id, sourceSceneId: this.source.id,
            currentSectionId: state.section?.id ?? null, currentBeatIndex: state.section ? state.beatIndex : null,
            currentLine: this.currentLine(game) ? { speaker: this.currentLine(game)!.speaker,
                text: this.currentLine(game)!.text, ...(this.currentLine(game)!.delivery ? { delivery: this.currentLine(game)!.delivery } : {}) } : null,
            completedSectionIds: [...(game.progress.scenes[this.source.runtime_id]?.scriptSections ?? [])],
            sections, interactions: sections.flatMap(section => section.interactions.map(item => ({ ...item, sectionId: section.id, optional: section.optional }))),
            directionLedger: state.directions.map(item => ({ ...item })), pendingAction: this.scriptAction(game) };
    }
}
