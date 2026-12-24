import type { Game } from '../core/Game';
import type { Actor, DialogueLine, DirectionRecord, MealPhase, Point, RuntimeScript, ScriptDirectionBeat, ScriptSection, StoryScript } from '../core/types';
import { face, followPath } from '../actors/Actor';
import { cueSupporting, setSupportingSpeaker, supportingCueStatus } from '../actors/SupportingCharacters';
import { READING_BENCH } from '../actors/ReadingAppearance';
import { advanceCrossing, advanceRide, startCrossing, startWaterRide } from './StageDirections';
import { PHOTO_DISSOLVE_MS, photoGroups, type PhotoGroup } from './storyPhotos';
import { holdEffect, releaseEffect } from '../systems/SceneEffects';

type PhotoSequence = { kind: 'photos'; ids: readonly string[]; captions?: readonly string[] };
type PendingDirection =
    | PhotoSequence
    | { kind: 'pause'; remainingMs: number }
    | { kind: 'timelapse'; elapsedMs: number }
    | { kind: 'reading'; elapsedMs: number }
    | { kind: 'canoe-away' | 'water-ride' | 'cover-ears' }
    | { kind: 'seating' }
    | { kind: 'motion'; actor: Actor['id']; resumeSameBeat?: boolean; reading?: boolean; companionWalk?: boolean; holdMs?: number; watch?: Point; cueAfter?: string; cueActor?: string };

function directionDuration(beat: ScriptDirectionBeat): number {
    return Math.max(100, Math.min(3000, Number(beat.action_options?.duration_ms ?? 600)));
}

interface Playback {
    section: ScriptSection | null;
    entering: boolean;
    beatIndex: number;
    pending: PendingDirection | null;
    directions: DirectionRecord[];
    lastClockMs: number;
    startPlatformer: boolean;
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
            state = { section: null, entering: false, beatIndex: 0, pending: null, directions: [],
                lastClockMs: game.currentTimeMs, startPlatformer: false };
            this.sessions.set(game, state);
        }
        return state;
    }

    load(game: Game): void {
        this.sessions.delete(game);
        this.state(game);
        if (game.content.fixedSeating) {
            for (const actor of game.actors) Object.assign(actor, game.location.seats[actor.id]);
            face(game.state.player, game.state.companion);
            face(game.state.companion, game.state.player);
        }
        if (game.content.fixedSeating || game.content.activity === 'seated-meal' || game.content.activity === 'canoe') {
            for (const actor of game.actors) { actor.pose = 'sit'; actor.moving = false; }
        }
        game.markScriptChanged();
    }

    synchronizeClock(game: Game): void { this.state(game).lastClockMs = game.currentTimeMs; }

    enter(game: Game, photoId?: string): void {
        for (const actor of game.supporting.actors) {
            if (game.location.id === 'turin-apartment') actor.visible = game.scriptSectionCompleted('dinner');
            if (actor.id === 'paul') actor.visible = game.scriptSectionCompleted('birthday');
        }
        if (photoId && this.restorePhoto(game, photoId)) return;
        const intro = game.activeScriptSections.map(id => this.source.sections.find(section => section.id === id))
            .find(section => section?.trigger === 'entry' && !this.completed(game, section));
        if (intro) this.play(game, intro, true);
    }

    leave(game: Game): void {
        const exit = this.source.sections.find(section => section.trigger === 'exit' && game.scriptSectionAvailable(section.id));
        if (exit && !this.completed(game, exit)) this.play(game, exit, false);
        else game.followRoute(1);
    }

    private completed(game: Game, section: ScriptSection): boolean {
        return game.scriptSectionCompleted(section.id);
    }

    private available(game: Game, section: ScriptSection): boolean {
        if (!game.scriptSectionAvailable(section.id)) return false;
        if (section.trigger === 'entry') return this.completed(game, section)
            && section.beats.some(beat => beat.type === 'dialogue' && beat.entry_only)
            && !game.repeatActionCompleted(section.id);
        if (section.id === 'carbonara-heat' && !game.scriptSectionCompleted('dinner')) return false;
        if (section.interactions.length === 0) return false;
        if (section.beats.some(beat => beat.type === 'direction' && beat.action === 'tv-coop'))
            return !game.activityCompleted('platformer');
        return !this.completed(game, section);
    }

    enabled(game: Game, id: string): boolean {
        if (game.state.mode !== 'world' || this.state(game).section) return false;
        if (game.coast.phase !== 'beach') return false;
        return this.source.sections.some(section => section.interactions.includes(id) && this.available(game, section)
            && !(['wip', 'tbd'].includes(section.review_status ?? '') && section.beats.every(beat => beat.type === 'direction'))
           );
    }

    interact(game: Game, id: string): void {
        if (!this.enabled(game, id)) return;
        this.begin(game, id);
    }

    begin(game: Game, id: string): void {
        const section = this.source.sections.find(item => item.id === id || item.interactions.includes(id));
        if (!section || !this.available(game, section)) return;
        this.play(game, section, false);
    }

    private startSection(game: Game, section: ScriptSection, entering: boolean): Playback {
        const state = this.state(game);
        game.endStationaryUse();
        game.stop();
        state.section = section;
        state.entering = entering;
        state.beatIndex = 0;
        state.pending = null;
        state.startPlatformer = false;
        state.lastClockMs = game.currentTimeMs;
        game.state.sequence = section.id;
        game.state.lineIndex = 0;
        game.state.revealed = 0;
        game.state.mode = 'dialogue';
        return state;
    }

    private play(game: Game, section: ScriptSection, entering: boolean): void {
        if (game.state.mode !== 'world' || this.state(game).section) return;
        const state = this.startSection(game, section, entering);
        if (entering && game.state.stage === 'arrive') {
            this.approach(game, 'nur', {x: game.state.companion.x - 164, y: game.state.companion.y});
            state.pending = { kind: 'motion', actor: 'nur', resumeSameBeat: true };
            game.markScriptChanged();
            return;
        }
        // Both people walk straight to the open aisle. Keep their left/right
        // order so choosing another guest never makes them swap through each other.
        const chat = game.location.interactions.find(item => item.partnerPosition && item.sequence === section.id);
        if (chat?.partnerPosition) {
            const [left, right] = [chat.position, chat.partnerPosition].sort((a, b) => a.x - b.x);
            const [first, second] = [...game.actors].sort((a, b) => a.x - b.x);
            this.approach(game, first.id, left);
            this.approach(game, second.id, right);
            state.pending = { kind: 'motion', actor: first.id, companionWalk: true, resumeSameBeat: true };
            game.markScriptChanged();
            return;
        }
        const first = section.beats[0];
        const photo = first.type === 'direction' && first.action === 'memory-photo';
        if (!photo && section.id !== 'games' && game.prepareConversationSpace()) {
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

    advance(game: Game): void {
        const state = this.state(game);
        if (!state.section || game.state.mode !== 'dialogue') return;
        if (state.pending?.kind === 'photos') {
            const photo = game.scriptPresentation.photo;
            if (!photo || photo.elapsedMs < PHOTO_DISSOLVE_MS) return;
            const next = photo.index + 1;
            if (next < state.pending.ids.length) this.showPhoto(game, state.pending, next);
            else {
                // Keep closing pictures in frame until the destination replaces them.
                if (state.section.trigger !== 'exit') delete game.scriptPresentation.photo;
                state.pending = null;
                state.beatIndex++;
                this.seek(game);
            }
            return;
        }
        if (state.pending) return;
        const line = this.currentLine(game);
        if (!line) return;
        const length = Array.from(line.text).length;
        if (game.state.revealed < length) {
            game.state.revealed = length;
            this.reactToShout(game, state);
            return;
        }
        state.beatIndex++;
        this.seek(game);
    }

    /** Let the reaction overlap the fully revealed shout. Advancing early
     * waits only for the remaining gesture, and reading slowly never replays it. */
    private reactToShout(game: Game, state: Playback): void {
        if (state.pending || game.supporting.coverEarsMs !== undefined) return;
        const next = state.section?.beats[state.beatIndex + 1];
        if (next?.type !== 'direction' || next.action_options?.cue !== 'cover-ears') return;
        const line = this.currentLine(game);
        if (line && game.state.revealed >= Array.from(line.text).length)
            cueSupporting(game.supporting, 'cover-ears', undefined, directionDuration(next));
    }

    private seek(game: Game): void {
        const state = this.state(game);
        const section = state.section;
        if (!section) return;
        delete game.scriptPresentation.reactionPortrait;
        game.markScriptChanged();
        while (state.beatIndex < section.beats.length) {
            const beat = section.beats[state.beatIndex];
            if (beat.type === 'dialogue') {
                if (beat.entry_only && !state.entering) { state.beatIndex++; continue; }
                const speaker = setSupportingSpeaker(game.supporting, beat.speaker);
                this.faceSpeaker(game, beat.speaker, speaker?.position);
                if (beat.stage?.cue === 'shared-smile') game.scriptPresentation.serious = false;
                else if (beat.stage?.cue === 'air-fryer') game.scriptPresentation.tableau = 'air-fryer';
                // No matching whole shrug pose. Keep the authored emoji on screen.
                else if (beat.stage?.cue && beat.stage.cue !== 'shrug') cueSupporting(game.supporting, beat.stage.cue, beat.stage.actor, beat.stage.duration_ms);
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

    private faceSpeaker(game: Game, speaker: string, guest?: Point): void {
        if (game.scriptPresentation.tableau === 'kitchen') return;
        const floorActors = game.actors.filter(actor => actor.pose !== 'sit');
        const lead = floorActors.find(actor => actor.id === speaker.toLowerCase());
        const target = guest ?? lead;
        if (!target) return;
        if (game.scriptPresentation.tableau === 'suspects' && lead?.id === 'nur') {
            const suspect = game.supporting.actors.find(person => person.id === 'jonathan');
            if (suspect) for (const actor of floorActors) face(actor, suspect.position);
            return;
        }
        for (const actor of floorActors) {
            if (actor === lead) continue;
            face(actor, target);
            if (lead) face(lead, actor);
        }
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

    private photos(beat: ScriptDirectionBeat): PhotoSequence {
        const { cue, captions } = beat.action_options!;
        return { kind: 'photos', ids: photoGroups[cue as PhotoGroup], captions: captions as string[] | undefined };
    }

    private showPhoto(game: Game, pending: PhotoSequence, index: number) {
        game.scriptPresentation.photo = { id: pending.ids[index], index, count: pending.ids.length, year: pending.captions?.[index], elapsedMs: 0 };
        game.markScriptChanged();
        game.persist();
    }

    private restorePhoto(game: Game, restoreId: string): boolean {
        for (const section of this.source.sections) {
            if (!game.scriptSectionAvailable(section.id)) continue;
            const beatIndex = section.beats.findIndex(beat => beat.type === 'direction' && beat.action === 'memory-photo');
            if (beatIndex < 0) continue;
            const pending = this.photos(section.beats[beatIndex] as ScriptDirectionBeat);
            const index = pending.ids.indexOf(restoreId);
            if (index < 0) continue;
            const state = this.startSection(game, section, section.trigger === 'entry');
            state.beatIndex = beatIndex;
            if (restoreId && section.id === 'weekend') {
                // A position checkpoint alone cannot restore the two seated poses.
                for (const actor of game.actors) {
                    const seat = game.location.seats[actor.id];
                    actor.x = seat.x; actor.y = seat.y;
                    actor.pose = 'sit';
                    actor.direction = actor.id === 'nur' ? 'right' : 'left';
                }
                holdEffect(game.scriptPresentation.effects, 'beers');
            }
            state.pending = pending;
            this.showPhoto(game, pending, index);
            return true;
        }
        return false;
    }

    private direction(game: Game, beat: ScriptDirectionBeat): { status: DirectionRecord['status']; detail?: string; pending?: PendingDirection } {
        const state = this.state(game);
        const milliseconds = directionDuration(beat);
        const view = game.scriptPresentation;
        const cue = String(beat.action_options?.cue ?? '');
        const wait = (ms: number) => ({ status: 'enacted' as const, pending: { kind: 'pause' as const, remainingMs: ms } });
        switch (beat.action) {
            case 'tv-coop':
                state.startPlatformer = true;
                return { status: 'enacted' };
            case 'scenery':
                if (state.section?.id === 'depart') {
                    // Another evening, after the trip. Reuse the last twilight lighting.
                    view.tableau = 'date-3';
                    return { status: 'enacted' };
                }
                if (state.section?.id === 'night' && !cue) {
                    view.serious = true;
                    return { status: 'enacted' };
                }
                if (cue === 'hanoi-close') {
                    view.passage = { kind: 'hanoi', elapsedMs: 0, durationMs: 3850 };
                    return wait(view.passage.durationMs);
                }
                if (state.section?.id === 'unpack' && !cue) {
                    // The two unlabelled scenery beats bookend the conversation on the sofa.
                    if (state.beatIndex === 0) {
                        view.tableau = 'sofa';
                        return { status: 'enacted' };
                    }
                    view.tableau = 'at-home';
                    return wait(750);
                }
                if (cue) {
                    view.tableau = cue;
                    if (cue === 'gather' || cue === 'flirt') cueSupporting(game.supporting, cue);
                    view.caption = String(beat.action_options?.caption ?? '');
                    if (cue === 'dinner') {
                        for (const guest of game.supporting.actors) guest.visible = true;
                        cueSupporting(game.supporting, 'carbonara');
                    }
                    if (cue === 'kitchen') for (const actor of game.actors) actor.direction = 'right';
                    return wait(cue === 'rejection' || cue === 'applications' ? 1350 : cue === 'gather' ? 1150 : 650);
                }
                if (game.location.id === 'vonder-apartment' && state.section?.id === 'games') {
                    holdEffect(game.scriptPresentation.effects, 'television');
                    return { status: 'enacted', detail: 'Both complete gaming poses occupy registered blue-sofa contacts; hands and naturally held controllers belong to their illustrations. The TV is lit, and world feet remain safely on the floor.' };
                }
                return { status: 'enacted', detail: 'The existing approved setting supplies this ambient staging.' };
            case 'story-pause': return { status: 'enacted', pending: { kind: 'pause', remainingMs: 900 } };
            case 'memory-photo': {
                const pending = this.photos(beat);
                this.showPhoto(game, pending, 0);
                return { status: 'enacted', pending };
            }
            case 'face-companion':
                if (game.content.companion) { face(game.state.player, game.state.companion); face(game.state.companion, game.state.player); }
                return { status: 'enacted' };
            case 'sit-beers':
                if (game.location.id !== 'modena-2019') break;
                game.seat();
                if (game.state.stage === 'conversation') {
                    holdEffect(game.scriptPresentation.effects, 'beers');
                    return { status: 'enacted' };
                }
                return { status: 'enacted', pending: { kind: 'seating' } };
            case 'pause':
                if (cue === 'ending') {
                    face(game.state.player, game.state.companion);
                    face(game.state.companion, game.state.player);
                    view.passage = { kind: 'ending', title: String(beat.action_options!.display),
                        elapsedMs: 0, holdMs: milliseconds, durationMs: milliseconds + 2400 };
                    return wait(view.passage.durationMs);
                }
                return wait(milliseconds);
            case 'phone':
                if (game.location.id === 'osaka-sushi') {
                    holdEffect(game.scriptPresentation.effects, 'phone');
                    if (beat.action_options?.cue === 'phone-typing-and-sushi-steal') {
                        game.scriptPresentation.sushiSteal = { elapsedMs: 0, durationMs: 2400 };
                        this.meal(game, 'phone-use', 'natsumi', 2400);
                        return { status: 'enacted', pending: { kind: 'pause', remainingMs: 2400 } };
                    }
                    this.meal(game, 'phone-pass', 'nur', milliseconds);
                    return { status: 'enacted', pending: { kind: 'pause', remainingMs: milliseconds } };
                }
                game.scriptPresentation.phoneCall = true;
                return { status: 'enacted' };
            case 'facepalm':
                game.scriptPresentation.reactionPortrait = 'nurFacepalm';
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 950 } };
            case 'care':
                // Natsumi puts down the handset to attend to Naru.
                releaseEffect(game.scriptPresentation.effects, 'phone');
                this.meal(game, 'care', 'natsumi', 1500);
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 450 } };
            case 'meal':
                this.meal(game, 'look', '', 1400);
                return { status: 'enacted' };
            case 'supporting': {
                const cue = String(beat.action_options?.cue ?? '');
                const actor = typeof beat.action_options?.actor === 'string' ? beat.action_options.actor : undefined;
                if (cue === 'cover-ears') {
                    if (game.supporting.coverEarsMs === undefined) cueSupporting(game.supporting, cue, actor, milliseconds);
                    return { ...supportingCueStatus(game.supporting, cue),
                        pending: game.supporting.coverEarsMs ? { kind: 'cover-ears' } : undefined };
                }
                if (cue === 'eggs-off-heat') {
                    // Leave the cook visible and give Enrico room to back away.
                    cueSupporting(game.supporting, 'carbonara');
                    this.approach(game, 'nur', { x: 640, y: 698 });
                    this.approach(game, 'enrico', { x: 468, y: 658 });
                    return { ...supportingCueStatus(game.supporting, cue), pending: { kind: 'motion', actor: 'enrico', companionWalk: true, cueAfter: cue, cueActor: actor } };
                }
                if (cue === 'dramatic-entrance') {
                    const guest = game.supporting.actors.find(person => person.id === actor);
                    if (guest) for (const listener of game.actors) face(listener, guest.position);
                }
                cueSupporting(game.supporting, cue, actor, milliseconds);
                const result = supportingCueStatus(game.supporting, cue);
                return beat.action_options?.wait === true
                    ? { ...result, pending: { kind: 'pause', remainingMs: milliseconds } }
                    : result;
            }
            case 'canoe':
                startCrossing(game);
                return { status: 'enacted' };
            case 'wasp':
                holdEffect(game.scriptPresentation.effects, 'wasp');
                if (game.scriptPresentation.canoe) game.scriptPresentation.canoe.frantic = true;
                return { status: 'enacted' };
            case 'canoe-away':
                return { status: 'enacted', pending: { kind: 'canoe-away' } };
            case 'surf':
            case 'windsurf':
                startWaterRide(game, beat.action);
                return { status: 'enacted', pending: { kind: 'water-ride' } };
            case 'timelapse':
                if (game.location.id === 'modena-2019') {
                    // Four evenings, then a short dissolve back to the table for the invitation.
                    view.tableau = 'date-0';
                    view.passage = { kind: 'montage', elapsedMs: 0, durationMs: 4 * 1200 + 650 };
                    return wait(view.passage.durationMs);
                }
                holdEffect(game.scriptPresentation.effects, 'seasons');
                game.scriptPresentation.timelapse = { frame: 0, elapsedMs: 0, durationMs: Number(beat.action_options?.frames) * 1100, active: true };
                return { status: 'enacted', pending: { kind: 'timelapse', elapsedMs: 0 } };
            case 'icecream':
                holdEffect(game.scriptPresentation.effects, 'icecream');
                return { status: 'enacted', pending: { kind: 'pause', remainingMs: 800 } };
            case 'bench-read':
                if (game.location.id !== 'windsor-long-walk') break;
                view.readingDurationMs = Number(beat.action_options!.duration_ms);
                this.approach(game, 'enrico', READING_BENCH.approach);
                return { status: 'enacted', pending: { kind: 'motion', actor: 'enrico', reading: true } };
            case 'gesture':
                if (game.location.id === 'turin-apartment' && beat.action_options?.actor === 'enrico') {
                    this.approach(game, 'enrico', { x: 512, y: 737 });
                    const friso = game.supporting.actors.find(actor => actor.id === 'friso');
                    return { status: 'enacted', pending: { kind: 'motion', actor: 'enrico', watch: friso?.position } };
                }
                if (view.tableau === 'air-fryer') {
                    // The pointing drawing wears the canal blazer. Keep both kitchen outfits.
                    const enrico = this.actor(game, 'enrico');
                    this.actor(game, 'nur').direction = 'left';
                    this.approach(game, 'enrico', { x: enrico.x - 34, y: enrico.y + 12 });
                    return { status: 'enacted', pending: { kind: 'motion', actor: 'enrico', holdMs: 550 } };
                }
                for (const actor of game.actors) actor.direction = 'right';
                view.pointing = true;
                return wait(1050);
            case 'walk-companion': {
                for (const actor of game.actors) this.approach(game, actor.id, { x: actor.x + 110, y: actor.y });
                return { status: 'enacted', pending: { kind: 'motion', actor: game.state.player.id, companionWalk: true } };
            }
        }
        return { status: 'preserved-gap', detail: String(beat.action_options?.detail ?? 'The exact direction is retained; dedicated staging/art is not available.') };
    }

    private finish(game: Game, section: ScriptSection): void {
        const state = this.state(game);
        const wasEntry = state.entering;
        delete game.scriptPresentation.phoneCall;
        delete game.scriptPresentation.pointing;
        game.state.mode = 'world';
        game.state.sequence = '';
        game.state.lineIndex = 0;
        game.state.revealed = 0;
        state.section = null;
        state.entering = false;
        state.pending = null;
        this.meal(game, 'idle', '', 0);
        cueSupporting(game.supporting, 'section-end');
        game.state.player.moving = false;
        for (const id of section.interactions) game.state.observations.add(id);
        game.completeScriptSection(section.id, section.trigger === 'entry' && !wasEntry);
        if (game.location.id === 'modena-2019') {
            game.state.stage = 'together';
        }
        game.persist();
        if (section.id === 'barilla' || game.location.id === 'vonder-common') {
            delete game.scriptPresentation.tableau;
            delete game.scriptPresentation.caption;
        }
        if (section.trigger === 'exit') game.followRoute(1);
        else if (state.startPlatformer) game.startPlatformer();
        else if (wasEntry) this.enter(game);
        game.markScriptChanged();
        game.refreshNearest();
    }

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
        const chat = id && game.location.interactions.some(item => item.id === id && item.partnerPosition);
        if (chat || game.content.fixedSeating || game.content.activity === 'canoe' || game.content.activity === 'coast' && game.coast.phase !== 'beach') {
            if (id) this.interact(game, id);
            return true;
        }
        return false;
    }

    update(game: Game, dt: number): boolean {
        const state = this.state(game);
        const deltaMs = Math.max(0, game.currentTimeMs - state.lastClockMs);
        state.lastClockMs = game.currentTimeMs;
        this.reactToShout(game, state);
        const effects = game.scriptPresentation.effects;
        const meal = game.scriptPresentation.meal;
        if (meal.phase !== 'idle') meal.elapsedMs = Math.min(meal.durationMs, meal.elapsedMs + deltaMs);
        const steal = game.scriptPresentation.sushiSteal;
        if (steal) steal.elapsedMs = Math.min(steal.durationMs, steal.elapsedMs + deltaMs);
        if (game.content.activity === 'seated-meal') {
            for (const actor of game.actors) { actor.pose = 'sit'; actor.moving = false; }
        }
        const photo = game.scriptPresentation.photo;
        if (photo && state.pending?.kind === 'photos') {
            // Finish the dissolve before accepting a new press. There is no viewing timeout.
            photo.elapsedMs = Math.min(PHOTO_DISSOLVE_MS, photo.elapsedMs + dt * 1000);
            return true;
        }
        const passage = game.scriptPresentation.passage;
        if (passage) {
            passage.elapsedMs = Math.min(passage.durationMs, passage.elapsedMs + deltaMs);
            if (passage.kind === 'montage') {
                const frame = Math.min(4, Math.floor(passage.elapsedMs / 1200));
                if (game.scriptPresentation.tableau !== 'date-' + frame) {
                    game.scriptPresentation.tableau = 'date-' + frame;
                    const seated = frame % 2 === 0;
                    for (const actor of game.actors) {
                        const point = seated ? game.location.seats[actor.id] : game.location.stand[actor.id];
                        actor.x = point.x - (frame === 1 ? 300 : 0); actor.y = point.y + (frame === 1 ? 42 : 0);
                        actor.pose = seated ? 'sit' : 'idle';
                        actor.direction = actor.id === 'nur' ? 'right' : 'left';
                    }
                    if (seated) holdEffect(effects,'beers'); else delete effects.beers;
                }
            }
        }
        const crossingFinished = advanceCrossing(game, dt, state.pending?.kind === 'canoe-away');
        if (state.pending?.kind === 'canoe-away' && crossingFinished) {
            delete game.scriptPresentation.canoe;
            releaseEffect(effects, 'wasp');
            state.pending = null; state.beatIndex++; this.seek(game);
        } else if (state.pending?.kind === 'cover-ears' && !game.supporting.coverEarsMs) {
            state.pending = null; state.beatIndex++; this.seek(game);
        } else if (state.pending?.kind === 'water-ride' && advanceRide(game, dt)) {
            state.pending = null; state.beatIndex++; this.seek(game);
        } else if (state.pending?.kind === 'timelapse') {
            state.pending.elapsedMs += deltaMs;
            const lapse = game.scriptPresentation.timelapse!;
            lapse.elapsedMs = state.pending.elapsedMs;
            lapse.frame = Math.min(lapse.durationMs / 1100 - 1, Math.floor(lapse.elapsedMs / 1100));
            if (lapse.elapsedMs >= lapse.durationMs) {
                releaseEffect(effects, 'seasons');
                lapse.active = false; state.pending = null; state.beatIndex++; this.seek(game);
            }
        } else if (state.pending?.kind === 'reading') {
            state.pending.elapsedMs += deltaMs;
            game.scriptPresentation.readingElapsedMs = state.pending.elapsedMs;
            if (state.pending.elapsedMs >= 700) {
                // Start the hold after the opening pose. Walking may end it early.
                game.scriptPresentation.readingPhase = 'reading';
                game.scriptPresentation.readingElapsedMs = 0;
                holdEffect(effects, 'motes');
                state.pending = null; state.beatIndex++; this.seek(game);
            }
        } else if (state.pending?.kind === 'pause') {
            state.pending.remainingMs -= deltaMs;
            if (state.pending.remainingMs <= 0) {
                // Save the completed story with the final title still on screen.
                if (passage?.kind === 'ending') game.onAnnounce(passage.title);
                else delete game.scriptPresentation.passage;
                delete game.scriptPresentation.pointing;
                state.pending = null;
                state.beatIndex++;
                this.seek(game);
            }
        } else if (state.pending?.kind === 'motion') {
            const pending = state.pending;
            const actor = this.actor(game, pending.actor);
            const move = (a: Actor) => followPath(a, dt, (point, x, y) => game.nav.slide(point, x, y));
            const actors = pending.companionWalk ? game.actors : [actor];
            // Both walkers must finish even when their routes around scenery differ.
            const arrived = actors.map(move).every(Boolean);
            if (pending.watch) face(actor, pending.watch);
            if (arrived) {
                actor.pose = pending.reading ? 'sit' : 'idle';
                actor.moving = false;
                if (pending.reading) {
                    actor.direction = 'right';
                    holdEffect(effects, 'book');
                    game.scriptPresentation.readingPhase = 'opening';
                    game.scriptPresentation.readingElapsedMs = 0;
                    state.pending = { kind: 'reading', elapsedMs: 0 };
                    return true;
                }
                if (pending.holdMs) {
                    state.pending = { kind: 'pause', remainingMs: pending.holdMs };
                    return true;
                }
                if (pending.cueAfter) cueSupporting(game.supporting, pending.cueAfter, pending.cueActor, 2200);
                state.pending = null;
                if (!pending.resumeSameBeat) state.beatIndex++;
                this.seek(game);
            }
        } else if (state.pending?.kind === 'seating' && game.state.stage === 'conversation') {
            holdEffect(effects, 'beers');
            state.pending = null;
            state.beatIndex++;
            game.state.mode = 'dialogue';
            this.seek(game);
        }
        return Boolean(game.content.fixedSeating) || game.content.activity === 'seated-meal' || game.content.activity === 'canoe';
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
        return { sourceHash: this.sourceHash, sceneId: this.source.runtime_id, sourceSceneId: this.source.id, entering: state.entering,
            currentSectionId: state.section?.id ?? null, currentBeatIndex: state.section ? state.beatIndex : null,
            currentLine: this.currentLine(game) ? { speaker: this.currentLine(game)!.speaker,
                text: this.currentLine(game)!.text, ...(this.currentLine(game)!.delivery ? { delivery: this.currentLine(game)!.delivery } : {}) } : null,
            completedSectionIds: [...game.completedScriptSections],
            sections, interactions: sections.flatMap(section => section.interactions.map(item => ({ ...item, sectionId: section.id, optional: section.optional }))),
            directionLedger: state.directions.map(item => ({ ...item })) };
    }
}
