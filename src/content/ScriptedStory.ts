import type { Game } from '../core/Game';
import type { Actor, DialogueLine, DirectionRecord, MealPhase, Point, RuntimeScript, ScriptAction, ScriptDirectionBeat, ScriptSection, StoryScript } from '../core/types';
import { actorScale, face, followPath } from '../actors/Actor';
import { cueSupporting, setSupportingSpeaker, supportingCueStatus } from '../actors/SupportingCharacters';
import { placementHand } from '../actors/PlacementAppearance';
import { routePoint } from '../activities/settings';
import { returnToShore, startWaterRide, UNPACKING_CONTACTS } from './StageDirections';

type PlacementAction = 'place-photo' | 'place-keepsake';
type PendingDirection =
    | { kind: 'pause'; remainingMs: number; clearIcecream?: boolean; bagsDrop?: boolean }
    | { kind: 'seating' }
    | { kind: 'input'; action: PlacementAction; label: string; target: number }
    | { kind: 'approach'; action: PlacementAction; actor: Actor['id']; target: number; clearActor?: Actor['id'] }
    | { kind: 'placing'; action: PlacementAction; actor: Actor['id']; target: number; remainingMs: number }
    | { kind: 'motion'; actor: Actor['id']; resumeSameBeat?: boolean };

interface Playback {
    section: ScriptSection | null;
    beatIndex: number;
    pending: PendingDirection | null;
    directions: DirectionRecord[];
    lastClockMs: number;
    enterWater: boolean;
    canoeProgress: number;
    canoeBurstMs: number;
}

/** One ordered source timeline per active scene. The source document owns all
 * story words; this small adapter owns input, staging and existing physical hooks.
 * WeakMap state keeps independent Game sessions isolated from the scene registry. */
export class ScriptedStory implements StoryScript {
    private readonly sessions = new WeakMap<Game, Playback>();

    constructor(readonly source: RuntimeScript, readonly sourceHash: string) {}

    private state(game: Game): Playback {
        let state = this.sessions.get(game);
        if (!state) {
            state = { section: null, beatIndex: 0, pending: null, directions: [],
                lastClockMs: game.currentTimeMs, enterWater: false, canoeProgress: 0, canoeBurstMs: 0 };
            this.sessions.set(game, state);
        }
        return state;
    }

    load(game: Game): void {
        this.sessions.delete(game);
        this.state(game);
        // Reconstruct placed scenery from completed source sections, without
        // replaying their speech or awarding memories again.
        for (const section of this.source.sections.filter(section => this.completed(game, section))) {
            for (const beat of section.beats) {
                if (beat.type !== 'direction') continue;
                if (beat.action === 'sit-beers') game.scriptPresentation.beers = true;
                if (beat.action === 'unpack') { game.scriptPresentation.boxes = true; game.scriptPresentation.bags = true; }
                if (beat.action === 'place-photo') game.scriptPresentation.photo = true;
                if (beat.action === 'place-keepsake')
                    game.scriptPresentation.keepsakes = Math.max(game.scriptPresentation.keepsakes, Number(beat.action_options?.target ?? 3));
                if (beat.action === 'supporting' && beat.action_options?.cue === 'arrival-bags') {
                    game.scriptPresentation.bags = true;
                    game.scriptPresentation.bagsProgress = 1;
                    cueSupporting(game.supporting, 'bags-down', 'enrico');
                    game.supporting.arrivalVisible = false;
                }
            }
        }
        game.scriptPresentation.boxesUnpacked = game.scriptPresentation.keepsakes;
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
        if (this.completed(game, section)) return true;
        const index = this.source.sections.indexOf(section);
        return this.source.sections.slice(0, index).filter(previous => !previous.optional)
            .every(previous => this.completed(game, previous));
    }

    enabled(game: Game, id: string): boolean {
        if (game.state.mode !== 'world' || this.state(game).section) return false;
        const interaction = game.location.interactions.find(item => item.id === id);
        if (!interaction) return false;
        if (game.content.activity === 'coast') {
            const waterControl = ['ashore', 'next-turn', 'sea-memory'].includes(id);
            if (game.coast.phase !== 'beach') return waterControl;
            if (waterControl) return false;
        }
        if (interaction.action === 'travel') return true;
        return this.source.sections.some(section => section.interactions.includes(id) && this.available(game, section));
    }

    interact(game: Game, id: string): void {
        if (!this.enabled(game, id)) return;
        const interaction = game.location.interactions.find(item => item.id === id)!;
        if (interaction.action === 'travel' && interaction.target) { game.travel(interaction.target); return; }
        if (id === 'ashore') { returnToShore(game); return; }
        if (id === 'next-turn') { startWaterRide(game, game.coast.phase === 'surf' ? 'windsurf' : 'surf'); return; }
        if (id === 'sea-memory' && interaction.memoryId) {
            game.unlockMemory(interaction.memoryId);
            game.openJourney(true);
            game.journey.memoryIndex = Math.max(0, game.content.memories.findIndex(memory => memory.id === interaction.memoryId));
            return;
        }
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
        game.stop();
        game.pauseActivity();
        state.section = section;
        state.beatIndex = 0;
        state.pending = null;
        state.enterWater = false;
        state.lastClockMs = game.currentTimeMs;
        game.state.sequence = section.id;
        game.state.lineIndex = 0;
        game.state.revealed = 0;
        game.state.mode = 'dialogue';
        if (game.prepareConversationSpace()) {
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
        const pending = this.state(game).pending;
        return pending?.kind === 'input' ? { kind: pending.action, label: pending.label } : null;
    }

    advance(game: Game): void {
        const state = this.state(game);
        if (!state.section || game.state.mode !== 'dialogue') return;
        if (state.pending) {
            if (state.pending.kind !== 'input') return;
            this.beginPlacement(game, state.pending.action, state.pending.target);
            return;
        }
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

    private beginPlacement(game: Game, action: PlacementAction, target: number): void {
        const kind = action === 'place-photo' ? 'photo' : 'keepsake';
        const who = kind === 'photo' ? 'enrico' : 'nur';
        const index = kind === 'photo' ? 0 : game.scriptPresentation.keepsakes;
        const actor = this.actor(game, who);
        const scale = actorScale(actor);
        game.scriptPresentation.placement = { phase: 'approach', kind, actor: who, index,
            elapsedMs: 0, durationMs: 650,
            from: { x: actor.x - 24 * scale, y: actor.y - 74 * scale },
            to: { ...(kind === 'photo' ? UNPACKING_CONTACTS.photograph : UNPACKING_CONTACTS.keepsakes[index]) } };
        this.approach(game, who, UNPACKING_CONTACTS.approach);
        const other = this.actor(game, who === 'nur' ? 'enrico' : 'nur');
        const occupied = Math.hypot(other.x - UNPACKING_CONTACTS.approach.x, other.y - UNPACKING_CONTACTS.approach.y) < 160;
        if (occupied) this.approach(game, other.id, { x: 1070, y: 875 });
        this.state(game).pending = { kind: 'approach', action, actor: who, target,
            ...(occupied ? { clearActor: other.id } : {}) };
        game.markScriptChanged();
    }

    private finishPlacement(game: Game, pending: Extract<PendingDirection, { kind: 'placing' }>): void {
        const state = this.state(game);
        const actor = this.actor(game, pending.actor);
        actor.pose = 'idle'; actor.moving = false; actor.path = [];
        game.scriptPresentation.placement.phase = 'idle';
        if (pending.action === 'place-photo') game.scriptPresentation.photo = true;
        else {
            game.scriptPresentation.keepsakes = Math.min(pending.target, game.scriptPresentation.keepsakes + 1);
            game.scriptPresentation.boxesUnpacked = game.scriptPresentation.keepsakes;
        }
        game.markScriptChanged();
        if (pending.action === 'place-keepsake' && game.scriptPresentation.keepsakes < pending.target) {
            state.pending = { kind: 'input', action: pending.action, label: 'Place keepsake', target: pending.target };
            return;
        }
        state.pending = null;
        state.beatIndex++;
        this.seek(game);
    }

    private direction(game: Game, beat: ScriptDirectionBeat): { status: DirectionRecord['status']; detail?: string; pending?: PendingDirection } {
        const state = this.state(game);
        const milliseconds = Math.max(100, Math.min(3000, Number(beat.action_options?.duration_ms ?? 600)));
        switch (beat.action) {
            case 'scenery': return { status: 'enacted', detail: 'The existing approved setting supplies this ambient staging.' };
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
                    this.meal(game, 'phone-pass', 'nur', milliseconds);
                    return { status: 'enacted', pending: { kind: 'pause', remainingMs: milliseconds } };
                }
                return { status: 'preserved-gap', detail: 'The exact phone-vibration direction is retained; this setting has no visible handset or vibration staging.' };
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
            case 'accelerate':
                game.scriptPresentation.scriptedPaddling = true;
                state.canoeBurstMs = 1200;
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 1200 } };
            case 'icecream':
                game.scriptPresentation.icecream = true;
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 800, clearIcecream: true } };
            case 'enter-water': state.enterWater = true; return { status: 'enacted' };
            case 'unpack':
                game.scriptPresentation.boxes = true;
                game.scriptPresentation.bags = true;
                this.approach(game, 'nur', { x: 1040, y: 740 });
                return { status: 'enacted', pending: { kind: 'motion', actor: 'nur' } };
            case 'find-photo':
                game.scriptPresentation.boxes = true;
                this.approach(game, 'enrico', { x: 1104, y: 700 });
                return { status: 'enacted', detail: 'The existing Modena illustration is used for the photograph placement.', pending: { kind: 'motion', actor: 'enrico' } };
            case 'place-photo':
                if (game.scriptPresentation.photo) return { status: 'enacted' };
                return { status: 'enacted', pending: { kind: 'input', action: 'place-photo', label: 'Place photograph', target: 1 } };
            case 'place-keepsake': {
                const target = Math.max(1, Math.min(3, Number(beat.action_options?.target ?? 3)));
                if (game.scriptPresentation.keepsakes >= target) return { status: 'enacted' };
                return { status: 'enacted', pending: { kind: 'input', action: 'place-keepsake', label: 'Place keepsake', target } };
            }
            case 'gesture':
                game.state.player.direction = 'right';
                if (game.content.companion) game.state.companion.direction = 'right';
                return { status: 'preserved-gap', detail: 'Actors face the indicated direction; a dedicated pointing pose is not available.' };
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
        game.scriptPresentation.placement.phase = 'idle';
        this.meal(game, 'idle', '', 0);
        cueSupporting(game.supporting, 'section-end');
        if (game.location.id === 'toya-farm') game.scriptPresentation.icecream = true;
        game.state.player.moving = false;
        for (const id of section.interactions) game.state.observations.add(id);
        game.completeScriptSection(section.id);
        for (const memoryId of section.memory_ids) game.unlockMemory(memoryId);
        if (game.location.id === 'modena-2019') {
            const required = this.source.sections.filter(item => !item.optional);
            if (section === required.at(-1) && required.every(item => this.completed(game, item))) {
                game.state.stage = 'complete';
                game.state.mode = 'ending';
            } else game.state.stage = 'together';
        }
        game.persist();
        game.resumeActivity();
        if (state.enterWater) { state.enterWater = false; startWaterRide(game, 'surf'); }
        game.markScriptChanged();
        game.refreshNearest();
    }

    dialogueEnded(_game: Game, _sequence: string): void { /* Completion is driven by the ordered beat cursor. */ }

    action(game: Game): boolean {
        if (this.state(game).section) return true;
        if (game.content.activity === 'coast' && game.coast.phase !== 'beach') {
            if (game.coast.phase === 'surf') startWaterRide(game, 'windsurf'); else returnToShore(game);
            return true;
        }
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
        if (state.pending?.kind === 'pause') {
            state.pending.remainingMs -= deltaMs;
            if (state.pending.bagsDrop) game.scriptPresentation.bagsProgress = Math.min(1, 1 - state.pending.remainingMs / 900);
            if (state.pending.remainingMs <= 0) {
                if (state.pending.clearIcecream) game.scriptPresentation.icecream = false;
                if (state.pending.bagsDrop) cueSupporting(game.supporting, 'bags-down', 'enrico');
                state.pending = null;
                state.beatIndex++;
                this.seek(game);
            }
        } else if (state.pending?.kind === 'motion' || state.pending?.kind === 'approach') {
            const pending = state.pending;
            if (pending.kind === 'approach' && pending.clearActor) {
                const other = this.actor(game, pending.clearActor);
                if (followPath(other, dt, (point, x, y) => game.nav.slide(point, x, y))) {
                    other.moving = false; other.pose = 'idle';
                    delete pending.clearActor;
                }
                return false;
            }
            const actor = this.actor(game, pending.actor);
            if (followPath(actor, dt, (point, x, y) => game.nav.slide(point, x, y))) {
                actor.direction = 'left'; actor.pose = 'idle'; actor.moving = false;
                if (pending.kind === 'approach') {
                    const placement = game.scriptPresentation.placement;
                    placement.phase = 'placing'; placement.elapsedMs = 0;
                    placement.from = placementHand(actor, placement);
                    state.pending = { ...pending, kind: 'placing', remainingMs: placement.durationMs };
                    game.markScriptChanged();
                } else {
                    state.pending = null;
                    if (!pending.resumeSameBeat) state.beatIndex++;
                    this.seek(game);
                }
            }
        } else if (state.pending?.kind === 'placing') {
            const previousElapsed = game.scriptPresentation.placement.elapsedMs;
            state.pending.remainingMs -= deltaMs;
            const placement = game.scriptPresentation.placement;
            placement.elapsedMs = Math.min(placement.durationMs, placement.durationMs - state.pending.remainingMs);
            const releaseMs = placement.durationMs * .65;
            if (previousElapsed < releaseMs) placement.from = placementHand(this.actor(game, state.pending.actor),
                { ...placement, elapsedMs: Math.min(placement.elapsedMs, releaseMs) });
            if (state.pending.remainingMs <= 0) this.finishPlacement(game, state.pending);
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
