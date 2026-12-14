import type { GameState, Point, Mode, Interactable, StorageLike, SceneContent, SaveData, LocationDefinition, ActivityState, CoastState, ScriptPresentation, DialogueLine } from './types';
import { distance } from './types';
import { scenes } from '../content/scenes';
import { Navigation } from '../systems/Navigation';
import { holdEffect, releaseEffect, updateEffects } from '../systems/SceneEffects';
import { SaveStore } from '../systems/SaveStore';
import { journeyStops, journeyStop } from '../content/journey';
import { storyFlow, interludes } from '../content/masterScript';
import { Interlude } from '../content/Interlude';
import { returnToShore } from '../content/StageDirections';
import { createActor, face, followPath, walkDirection, actorScale, perspective } from '../actors/Actor';
import { CHARACTERS } from '../actors/CharacterAppearance';
import { ActivitySession } from '../activities/ActivitySession';
import { activityForScene } from '../activities/settings';
import type { ActivityKind } from '../activities/types';
import { createSupportingPresentation, updateSupportingPresentation, supportingSnapshot, type SupportingPresentation } from '../actors/SupportingCharacters';
import { mealSnapshot } from '../actors/MealAppearance';

const FADE_HALF = .32;
const VICTORY_BEAT = .65;
export interface SceneTransition {
    arriving: boolean;
    secondsRemaining: number;
    destinationWorld: string;
}

type Transfer = { time: number; loaded: boolean } & (
    { kind: 'travel' | 'replay' | 'resume'; id: string; flowIndex: number; interludeIndex?: number } |
    { kind: 'activity-return'; dialogue?: DialogueLine }
);
/** Shared simulation for the portable build and Phaser host. All scene-specific
 * facts, routes, objectives and draft writing live under content/. */
export class Game {
    content!: SceneContent;
    nav!: Navigation;
    readonly save: SaveStore;
    readonly keys = new Set<string>();
    state!: GameState;
    progress: SaveData;
    readonly journey = {
        selectedSceneId: 'modena-2019', scrollY: 0,
        selectedFlowIndex: 0,
        revealSelection: true,
    };
    flowIndex = 0;
    interlude: Interlude | null = null;
    private activitySession: ActivitySession | null = null;
    private clockMs = 0;
    private focused = true;
    activity!: ActivityState;
    coast!: CoastState;
    scriptRevision = 0;
    scriptPresentation: ScriptPresentation = this.emptyScriptPresentation();
    supporting!: SupportingPresentation;
    private afterStanding: { point: Point; id?: string } | null = null;
    private pending: string | null = null;
    private followerClock = 0;
    private nextDialogueInput = 0;
    private journeyReturn: Mode = 'world';
    private transfer: Transfer | null = null;
    private readonly sectionsThisVisit = new Set<string>();
    private readonly actionsThisVisit = new Set<string>();
    private activityLine?: DialogueLine;
    couchAfterGame = false;
    onAnnounce: (text: string) => void = () => { };
    onScreenshot: () => void = () => { };
    hasSavedGame = false;
    constructor(storage?: StorageLike, public reviewMode = false, opening: 'world' | 'title' = 'world') {
        this.save = new SaveStore(storage);
        const saved = this.save.load();
        this.hasSavedGame = !!saved;
        this.progress = opening === 'title' ? this.emptyProgress() : saved ?? this.emptyProgress();
        this.loadScene('modena-2019', false, journeyStop('modena-2019')!.flowIndex, false);
        if (opening === 'title') {
            this.state.mode = 'title';
            this.progress = saved ?? this.emptyProgress();
        }
        else this.story.enter?.(this);
    }
    private emptyProgress(): SaveData { return { version: 6, sceneId: 'modena-2019', visited: [], memories: [], scenes: {} }; }
    get atOpening(): boolean {
        return this.state.mode === 'title' || this.state.mode === 'journey' && this.journeyReturn === 'title';
    }
    refreshTitleSave(): void {
        if (!this.atOpening || this.transfer) return;
        const saved = this.save.load();
        this.hasSavedGame = !!saved;
        this.progress = saved ?? this.emptyProgress();
    }
    newGame(confirmed = false): 'started' | 'confirm' | 'unavailable' {
        if (this.state.mode !== 'title' || this.transfer) return 'unavailable';
        this.refreshTitleSave();
        if (this.hasSavedGame && !confirmed) return 'confirm';
        const fresh = this.emptyProgress();
        fresh.generation = (this.progress.generation ?? 0) + 1;
        if (!this.save.save(fresh, { replace: confirmed && this.hasSavedGame }) && this.hasSavedGame) return 'unavailable';
        this.progress = fresh;
        this.travel('modena-2019');
        return 'started';
    }
    continueGame(): void {
        if (this.state.mode !== 'title' || this.transfer) return;
        this.refreshTitleSave();
        if (!this.hasSavedGame) return;
        const { sceneId, storyFlowIndex } = this.progress;
        const stop = journeyStop(sceneId, storyFlowIndex) ?? journeyStop(sceneId) ?? journeyStops[0];
        const interlude = storyFlowIndex !== undefined && storyFlow[storyFlowIndex]?.type === 'interlude'
            && storyFlowIndex === stop.flowIndex + 1;
        this.transfer = { kind: 'resume', id: stop.sceneId, flowIndex: stop.flowIndex,
            interludeIndex: interlude ? storyFlowIndex : undefined, time: 0, loaded: false };
    }
    get location(): LocationDefinition { return this.content.location; }
    get story() { return this.content.story; }
    get actors() { return this.content.companion ? [this.state.player, this.state.companion] : [this.state.player]; }
    get isTransitioning(): boolean { return this.transfer !== null; }
    /** The scene fade alone, measured on the same clock as its visual transition. */
    get sceneTransition(): SceneTransition | undefined {
        const transfer = this.transfer;
        if (!transfer || transfer.time < 0) return undefined;
        return {
            arriving: transfer.loaded,
            secondsRemaining: Math.max(0, FADE_HALF * (transfer.loaded ? 2 : 1) - transfer.time),
            destinationWorld: transfer.kind === 'travel' || transfer.kind === 'resume' ? scenes[transfer.id].location.worldId : this.location.worldId,
        };
    }
    get fade(): number {
        if (!this.transfer) return 0;
        const alpha = Math.max(0, 1 - Math.abs(this.transfer.time / FADE_HALF - 1));
        return alpha * alpha * (3 - 2 * alpha);
    }
    get activityReturning(): boolean { return this.transfer?.kind === 'activity-return'; }
    get line() { return this.interlude ? this.interlude.line : this.activityLine ?? this.story.currentLine?.(this); }
    get scriptAction() { return this.story.scriptAction?.(this) ?? null; }
    get currentTimeMs(): number { return this.clockMs; }
    markScriptChanged(): void { this.scriptRevision++; }
    pauseActivity(): void { this.timing?.setPaused(true, this.clockMs); }
    resumeActivity(): void { this.timing?.setPaused(!this.focused || this.state.mode !== 'world', this.clockMs); }
    private emptyScriptPresentation(): ScriptPresentation {
        return { effects: {}, scriptedPaddling: false,
            meal: { phase: 'idle', elapsedMs: 0, durationMs: 0, speaker: '' } };
    }
    get timing() { return this.activitySession?.timing ?? null; }
    get availableActivity(): ActivityKind | undefined {
        if (this.location.id === 'vonder-apartment' && !this.scriptSectionAvailable('games')) return undefined;
        return activityForScene[this.location.id];
    }
    get activityBest(): number { return this.timing ? this.progress.activityBests?.[this.timing.settings.kind] ?? 0 : 0; }
    /** Called only for a completed unassisted run; retry/assist never mint records. */
    recordActivityBest(kind: ActivityKind, score: number): void {
        if (!Number.isSafeInteger(score) || score > 1_000_000 || score <= (this.progress.activityBests?.[kind] ?? 0)) return;
        this.progress.activityBests ??= {};
        this.progress.activityBests[kind] = score;
    }
    get activityContact() { const session = this.activitySession; return session ? { ...session.contact, progress: session.presentationProgress } : null; }
    private initial(): GameState {
        const l = this.location, p = this.content.protagonist;
        const player = createActor(p, l.spawn), other = p === 'nur' ? 'enrico' : 'nur';
        const companion = createActor(other, l.companionSpawn);
        companion.direction = 'left';
        for (const a of [player, companion]) {
            a.calibration = l.calibration;
        }
        return { mode: 'world', stage: l.id === 'modena-2019' ? 'arrive' : this.content.companion ? 'together' : 'exploring', player, companion,
            elapsed: 0, sequence: '', lineIndex: 0, revealed: 0, nearest: null, target: null,
            observations: new Set(),
            debug: false, scaleGuide: false };
    }
    get routeStop() { return journeyStop(this.location.id, this.flowIndex) ?? journeyStop(this.location.id); }
    get activeScriptSections(): readonly string[] {
        const step = storyFlow[this.flowIndex];
        return step?.type === 'scene' && step.runtime_id === this.location.id ? step.sections : [];
    }
    scriptSectionAvailable(id: string): boolean { return this.activeScriptSections.includes(id); }
    get completedScriptSections(): readonly string[] {
        return [...this.sectionsThisVisit];
    }
    scriptSectionCompleted(id: string): boolean {
        return this.sectionsThisVisit.has(id);
    }
    repeatActionCompleted(id: string): boolean { return this.actionsThisVisit.has(`repeat:${id}`); }
    activityCompleted(kind: ActivityKind): boolean { return this.actionsThisVisit.has(`activity:${kind}`); }

    private loadScene(id: string, save: boolean, flowIndex: number, restoreArrival: boolean): void {
        if (!Object.hasOwn(scenes, id)) return;
        const content = scenes[id];
        if (!content)
            return;
        this.keys.clear();
        this.sectionsThisVisit.clear();
        this.actionsThisVisit.clear();
        this.flowIndex = flowIndex;
        if (restoreArrival) this.progress.storyFlowIndex = flowIndex;
        this.interlude = null;
        this.pending = null;
        this.followerClock = 0;
        this.activitySession = null;
        this.activityLine = undefined;
        this.couchAfterGame = false;
        this.afterStanding = null;
        this.scriptPresentation = this.emptyScriptPresentation();
        this.content = content;
        this.supporting = createSupportingPresentation(id);
        const l = this.location;
        this.nav = new Navigation(l.walkArea, l.obstacles, l.width, l.height);
        this.state = this.initial();
        this.coast = { phase: 'beach', surf: { ...(content.coast?.surfSpawn ?? l.spawn), direction: 'right', moving: false }, wind: { ...(content.coast?.windSpawn ?? l.companionSpawn), direction: 'left', moving: false }, elapsed: 0 };
        this.activity = { care: 0, nextCare: 9, bees: 0, beeTriggered: false };
        const s = this.state, stored = this.progress.scenes[id];
        s.observations = new Set(stored?.observations ?? []);
        // Choices are usable once per visit. Saved completion only suppresses
        // automatic openings on ordinary returns. Replay starts those again.
        if (restoreArrival) {
            for (const section of content.script.sections) {
                if (section.trigger === 'entry' && this.scriptSectionAvailable(section.id)
                    && stored?.scriptSections?.includes(section.id)) this.sectionsThisVisit.add(section.id);
            }
        }
        const firstSection = this.content.script.sections[0];
        if (restoreArrival && l.id === 'modena-2019' && (stored?.completedConversation
            || firstSection && stored?.scriptSections?.includes(firstSection.id))) {
            s.stage = 'together';
            Object.assign(s.player, l.stand.nur);
            Object.assign(s.companion, l.stand.enrico);
        }
        const p = restoreArrival ? stored?.player : undefined;
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y) && this.nav.walkable(p))
            Object.assign(s.player, p);
        if (p && content.companion && s.stage === 'together'
            && content.activity !== 'seated-meal' && content.activity !== 'canoe') {
            const spacing = 100 * Math.max(actorScale(s.player), actorScale(s.companion));
            if (distance(s.player, s.companion) < spacing || this.bodiesOverlap()) {
                // Only the protagonist position is saved. Establish the other
                // actor's free space before the scene's first visible frame.
                const point = this.companionSpace(spacing);
                if (point) { s.companion.x = point.x; s.companion.y = point.y; }
                face(s.companion, s.player);
            }
        }
        if (restoreArrival) this.progress.sceneId = id;
        if (!this.progress.visited.includes(id))
            this.progress.visited.push(id);
        this.journeyReturn = 'world';
        this.story.load?.(this);
        this.refreshNearest();
        this.onAnnounce(this.content.script.title);
        if (save)
            this.persist();
    }
    travel(id: string, flowIndex = journeyStop(id)?.flowIndex ?? 0): void {
        if (!Object.hasOwn(scenes, id)) return;
        this.transferScene('travel', id, flowIndex);
    }
    replayScene(): void {
        if (this.interlude || this.state.mode === 'journey') return;
        this.transferScene('replay', this.location.id, this.flowIndex);
    }
    private transferScene(kind: 'travel' | 'replay', id: string, flowIndex: number): void {
        if (this.transfer) return;
        this.timing?.setPaused(true, this.clockMs);
        this.story.synchronizeClock?.(this);
        this.persist();
        this.stop();
        this.transfer = { kind, id, time: 0, loaded: false, flowIndex };
    }
    private startInterlude(flowIndex: number): void {
        const step = storyFlow[flowIndex];
        if (step?.type !== 'interlude') return;
        const source = interludes.find(item => item.id === step.id);
        if (!source) return;
        this.clearActivity();
        this.stop();
        this.flowIndex = flowIndex;
        this.interlude = new Interlude(source);
        this.state.mode = 'dialogue';
        this.state.revealed = 0;
        this.markScriptChanged();
        this.persist();
    }
    private finishInterlude(): void {
        const interlude = this.interlude;
        if (!interlude?.finished || !interlude.destination) return;
        this.progress.completedInterludes = [...new Set([...(this.progress.completedInterludes ?? []), interlude.source.id])];
        const nextIndex = this.flowIndex + 1;
        // Keep the black call surface through departure. loadScene replaces it
        // with the canal beneath the fully opaque frame.
        this.travel(interlude.destination, nextIndex);
    }
    private travelRoute(direction: -1 | 1): void {
        let index = this.flowIndex + direction;
        while (direction < 0 && storyFlow[index]?.type === 'interlude') index--;
        const step = storyFlow[index];
        if (step?.type === 'interlude') this.startInterlude(index);
        else if (step?.type === 'scene') this.travel(step.runtime_id, index);
    }
    /** Session-only testing access. Toggling never grants memories or story completion. */
    toggleTestMode(): void {
        this.reviewMode = !this.reviewMode;
        this.notice(this.reviewMode ? 'Test on.' : 'Test off.');
    }
    openJourney(): void {
        if (this.isTransitioning)
            return;
        this.keys.clear();
        const s = this.state;
        if (s.mode === 'journey') {
            this.closeJourney();
            return;
        }
        this.timing?.setPaused(true, this.clockMs);
        this.journeyReturn = s.mode;
        this.story.synchronizeClock?.(this);
        const saved = s.mode === 'title' && this.hasSavedGame
            ? journeyStop(this.progress.sceneId, this.progress.storyFlowIndex) ?? journeyStop(this.progress.sceneId) : undefined;
        this.selectJourneyScene(saved?.sceneId ?? this.location.id, saved?.flowIndex ?? this.routeStop?.flowIndex ?? this.flowIndex);
        s.mode = 'journey';
    }
    closeJourney(): void {
        if (this.state.mode !== 'journey')
            return;
        this.keys.clear();
        this.state.mode = this.journeyReturn;
        this.story.synchronizeClock?.(this);
        this.timing?.setPaused(!this.focused || this.state.mode !== 'world', this.clockMs);
    }
    selectJourneyScene(id: string, flowIndex = journeyStop(id)?.flowIndex ?? 0): void {
        if (!Object.hasOwn(scenes, id)) return;
        this.journey.selectedSceneId = id;
        this.journey.selectedFlowIndex = flowIndex;
        this.journey.revealSelection = true;
    }
    journeyMove(delta: number): void {
        const index = journeyStops.findIndex(stop => stop.flowIndex === this.journey.selectedFlowIndex);
        const next = Math.max(0, Math.min(journeyStops.length - 1, index + delta));
        this.selectJourneyScene(journeyStops[next].sceneId, journeyStops[next].flowIndex);
    }
    visitJourneyScene(): void {
        if (this.atOpening) {
            this.refreshTitleSave();
            this.travel(this.journey.selectedSceneId, this.journey.selectedFlowIndex);
        } else if (this.journey.selectedSceneId === this.location.id && this.journey.selectedFlowIndex === (this.routeStop?.flowIndex ?? this.flowIndex)) this.closeJourney();
        else this.travel(this.journey.selectedSceneId, this.journey.selectedFlowIndex);
    }
    get activeInteractions(): Interactable[] {
        const s = this.state, activity = this.availableActivity;
        return this.location.interactions.filter(h => h.action === 'activity'
            ? activity && !this.activityCompleted(activity) && s.mode === 'world' && !this.timing
            : h.action !== 'travel' && this.story.enabled(this, h.id))
            .map(h => h.id === 'enrico' ? { ...h, position: { x: s.companion.x, y: s.companion.y } } : h);
    }
    notice(text: string): void { this.onAnnounce(text); }
    stop(): void {
        this.keys.clear();
        for (const actor of this.actors) {
            actor.path = [];
            actor.moving = false;
            actor.pace = 0;
            actor.settleTime = 0;
            if (actor.pose !== 'sit') actor.pose = 'idle';
        }
        this.pending = null;
        this.state.target = null;
    }
    /** Resume floor exploration. A carried/stowed prop follows its owner out
     * of the stationary pose. The TV screen stays in the room to fade. */
    endStationaryUse(): void {
        const presentation = this.scriptPresentation;
        const effects = presentation.effects;
        if (this.couchAfterGame) {
            this.couchAfterGame = false;
            releaseEffect(effects, 'television');
        }
        delete effects.icecream;
        if (effects.book !== 'in-use') return;
        delete effects.book;
        presentation.readingPhase = undefined;
        presentation.readingElapsedMs = undefined;
        const reader = this.actors.find(actor => actor.id === 'enrico');
        if (reader?.pose === 'sit') reader.pose = 'idle';
        this.markScriptChanged();
    }
    /** Finish a safe step aside before floor dialogue freezes ordinary following.
     * The same clearance/search is used by live following; no actor teleports. */
    prepareConversationSpace(): boolean {
        const { player, companion } = this.state;
        if (!this.content.companion || player.pose === 'sit' || companion.pose === 'sit'
            || this.content.activity === 'seated-meal' || this.content.activity === 'canoe'
            || this.coast.phase !== 'beach') return false;
        const spacing = 100 * Math.max(actorScale(player), actorScale(companion));
        if (distance(player, companion) >= spacing && !this.bodiesOverlap()) return false;
        const target = this.companionSpace(spacing);
        if (!target) return false;
        companion.path = this.nav.path(companion, target);
        companion.pose = companion.path.length ? 'walk' : 'idle';
        companion.speed = 154;
        return companion.path.length > 0;
    }
    beginDialogue(sequence: string): void {
        this.story.begin?.(this, sequence);
    }
    advance(): void {
        if (this.activityLine && this.state.mode === 'dialogue' && !this.isTransitioning) {
            const length = Array.from(this.activityLine.text).length;
            if (this.state.revealed < length) this.state.revealed = length;
            else {
                this.activityLine = undefined;
                this.state.mode = 'world';
                this.state.revealed = 0;
                this.refreshNearest();
                this.markScriptChanged();
            }
            return;
        }
        if (this.interlude) {
            if (this.state.mode !== 'dialogue' || this.isTransitioning) return;
            const line = this.interlude.line;
            if (!line) return;
            if (this.state.revealed < Array.from(line.text).length) this.state.revealed = Array.from(line.text).length;
            else { this.interlude.advance(); this.state.revealed = 0; this.markScriptChanged(); this.finishInterlude(); }
            return;
        }
        if (this.state.mode === 'dialogue' && !this.isTransitioning) this.story.advance?.(this);
    }
    activate(id: string): void {
        if (this.isTransitioning) return;
        if (id === '@previous' || id === '@next') {
            if (this.interlude || this.state.mode === 'journey') return;
            this.travelRoute(id === '@previous' ? -1 : 1);
            return;
        }
        if (this.activeInteractions.some(interaction => interaction.id === id && interaction.action === 'activity')) {
            this.startActivity();
            return;
        }
        this.story.interact(this, id);
    }
    seat(): void {
        if (this.location.id !== 'modena-2019')
            return;
        const s = this.state;
        if (this.actors.every(actor => actor.pose === 'sit')) { s.stage = 'conversation'; return; }
        this.stop();
        s.mode = 'world';
        s.stage = 'seating';
        s.player.pose = 'walk';
        s.companion.pose = 'walk';
        s.player.path = [this.location.stand.nur, { x: 854, y: 749 }, this.location.seats.nur];
        s.companion.path = [{ x: 1100, y: 789 }, { x: 1100, y: 748 }, this.location.seats.enrico];
        s.player.speed = 155;
        s.companion.speed = 155;
    }
    standUp(): void {
        const s = this.state;
        for (const a of this.actors) {
            a.pose = 'walk';
            a.moving = true;
            a.speed = 154;
        }
        s.stage = 'leaving';
        s.player.path = [{ x: 852, y: 752 }, this.location.stand.nur];
        s.companion.path = [{ x: 1101, y: 753 }, this.location.stand.enrico];
    }
    action(): void {
        if (this.isTransitioning)
            return;
        if (this.state.mode === 'dialogue') {
            const line = this.line;
            if (!line) return;
            if (this.clockMs < this.nextDialogueInput && this.state.revealed >= Array.from(line.text).length) return;
            this.advance();
            this.nextDialogueInput = this.clockMs + 180;
            return;
        }
        if (this.state.mode === 'world' && this.story.action?.(this))
            return;
        if (this.state.mode === 'world' && this.state.nearest)
            this.activate(this.state.nearest.id);
    }
    startActivity(kind: ActivityKind | undefined = this.availableActivity): void {
        if (!kind || this.state.mode !== 'world' || this.isTransitioning)
            return;
        const coastKind = this.coast.phase === 'surf' ? 'surf' : this.coast.phase === 'windsurf' ? 'windsurf' : undefined;
        if (kind !== this.availableActivity && kind !== coastKind)
            return;
        if (this.activityCompleted(kind) && this.activitySession?.kind !== kind) return;
        this.endStationaryUse();
        this.stop();
        if (kind === 'platformer') holdEffect(this.scriptPresentation.effects, 'television');
        this.activitySession = new ActivitySession(kind, this.clockMs);
        const { title, goal, controls } = this.activitySession.timing.settings;
        this.notice(`${title}. ${goal} ${controls}`);
    }
    clearActivity(): void {
        const kind = this.activitySession?.kind;
        if (kind === 'platformer' && !this.couchAfterGame) releaseEffect(this.scriptPresentation.effects, 'television');
        if (kind === 'canoe') releaseEffect(this.scriptPresentation.effects, 'wasp');
        this.activitySession = null;
        this.stop();
    }
    returnAfterActivity(kind: ActivityKind): void {
        const ending = this.content.script.activity_completion;
        if (this.transfer || ending?.kind !== kind) return;
        this.transfer = { kind: 'activity-return', time: -VICTORY_BEAT, loaded: false, dialogue: ending.dialogue };
    }

    private updateTransfer(dt: number): void {
        const transfer = this.transfer!;
        transfer.time += dt;
        if (!transfer.loaded && transfer.time >= FADE_HALF) {
            transfer.loaded = true;
            transfer.time = FADE_HALF;
            if (transfer.kind !== 'activity-return') {
                const replay = transfer.kind === 'replay';
                const resume = transfer.kind === 'resume';
                this.loadScene(transfer.id, !resume, transfer.flowIndex, !replay);
                if (resume) {
                    // Continuing the current visit keeps its completed choices consumed.
                    const saved = this.progress.scenes[transfer.id];
                    for (const id of this.progress.currentVisit?.sections ?? saved?.scriptSections ?? []) this.sectionsThisVisit.add(id);
                    for (const id of this.progress.currentVisit?.actions ?? saved?.completedActions ?? []) this.actionsThisVisit.add(id);
                    if (transfer.interludeIndex !== undefined) this.startInterlude(transfer.interludeIndex);
                    else this.persist();
                }
                if (!this.interlude) this.story.enter?.(this);
            } else {
                this.couchAfterGame = this.activitySession?.kind === 'platformer';
                this.clearActivity();
                if (transfer.dialogue) {
                    face(this.state.companion, this.state.player);
                    face(this.state.player, this.state.companion);
                }
                this.refreshNearest();
            }
        }
        if (transfer.time < FADE_HALF * 2) return;
        this.transfer = null;
        if (transfer.kind !== 'activity-return') {
            this.story.synchronizeClock?.(this);
            return;
        }
        if (!transfer.dialogue) return;
        this.activityLine = transfer.dialogue;
        this.state.mode = 'dialogue';
        this.state.revealed = 0;
        this.markScriptChanged();
        this.notice(`${this.activityLine.speaker}: ${this.activityLine.text}`);
    }
    activityAction(action: 'start' | 'retry' | 'assist' | 'skip' | 'exit'): void {
        if (this.state.mode !== 'world' || this.isTransitioning)
            return;
        if (action === 'start') {
            if (this.timing?.phase === 'practice') {
                this.timing.start(this.clockMs);
            } else if (!this.timing) this.startActivity();
            return;
        }
        const session = this.activitySession;
        if (!session)
            return;
        if (action === 'retry') {
            this.startActivity(session.kind);
            return;
        }
        if (action === 'assist') {
            session.timing.assist(this.clockMs);
            return;
        }
        if (action === 'skip') {
            session.timing.skip(this.clockMs);
            session.update(this, 0);
            return;
        }
        this.clearActivity();
        if (this.coast.phase !== 'beach')
            returnToShore(this);
        else
            this.notice('Back to the scene.');
        this.refreshNearest();
    }
    navigate(point: Point, interactId?: string): void {
        const s = this.state;
        if (s.mode !== 'world' || this.isTransitioning || ['seating', 'leaving'].includes(s.stage))
            return;
        if (this.timing) return;
        if (this.story.navigate?.(this, point, interactId))
            return;
        if (this.location.id === 'modena-2019' && s.player.pose === 'sit') {
            if (!interactId && distance(point, s.player) <= .01) return;
            this.afterStanding = { point: { x: point.x, y: point.y }, id: interactId };
            this.standUp();
            return;
        }
        const h = interactId ? this.activeInteractions.find(x => x.id === interactId) : undefined;
        if (this.content.activity === 'seated-meal') {
            if (h)
                this.activate(h.id);
            return;
        }
        if (this.content.activity === 'canoe' && h?.action === 'travel') {
            this.activate(h.id);
            return;
        }
        if (h && distance(s.player, h.position) < h.radius) {
            this.activate(h.id);
            return;
        }
        s.player.path = this.nav.path(s.player, h?.position ?? point);
        this.pending = h?.id ?? null;
        s.target = s.player.path.at(-1) ?? null;
    }
    returnToSquare(): void { this.stop(); this.state.mode = 'world'; this.state.stage = 'together'; this.persist(); }
    keyDown(key: string, repeat = false, timestampMs = this.clockMs): void {
        this.inputTimestamp(timestampMs);
        key = key.toLowerCase();
        if (this.isTransitioning || repeat) return;

        if (key === 'j' || key === 'escape') { this.openJourney(); return; }
        if (key === 'm') { this.openJourney(); return; }
        if (this.state.mode === 'journey') {
            if (key === 't') this.toggleTestMode();
            else if (key === 'arrowup' || key === 'arrowdown' || key === 'tab') this.journeyMove(key === 'arrowup' ? -1 : 1);
            else if (key === 'home' || key === 'end') {
                const stop = key === 'home' ? journeyStops[0] : journeyStops.at(-1)!;
                this.selectJourneyScene(stop.sceneId, stop.flowIndex);
            }
            else if (key === 'pageup' || key === 'pagedown') this.journeyMove(key === 'pageup' ? -5 : 5);
            else if (key === 'enter' || key === 'e' || key === ' ') this.visitJourneyScene();
            return;
        }
        if (key === 'p') this.onScreenshot();
        if (key === 'f3') this.state.debug = !this.state.debug;
        if (key === 'f4' && this.state.mode === 'world') this.state.scaleGuide = !this.state.scaleGuide;

        if (this.state.mode === 'world' && this.timing) {
            if (key === 'r') this.activityAction('retry');
            else if (key === 'x') this.activityAction('exit');
            else {
                this.timing.setPaused(!this.focused, timestampMs);
                this.timing.pressKey(key, timestampMs, repeat);
            }
            return;
        }
        if (key === 't' && this.state.mode === 'world') this.startActivity();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
            if (this.state.mode === 'world') {
                if (this.location.id === 'modena-2019' && this.state.player.pose === 'sit' && this.state.stage === 'together') this.standUp();
                this.keys.add(key);
            }
        } else if (key === 'e' || key === ' ' || key === 'enter') this.action();
    }
    keyUp(key: string): void { key = key.toLowerCase(); this.keys.delete(key); this.timing?.releaseKey(key); }
    inputTimestamp(timestampMs: number): void {
        if (Number.isFinite(timestampMs)) this.clockMs = Math.max(this.clockMs, timestampMs);
    }
    focusLost(timestampMs = this.clockMs): void {
        this.inputTimestamp(timestampMs);
        if (this.focused && this.state.mode === 'world' && this.state.player.moving && !this.transfer && !this.timing) {
            const latest = this.save.load();
            if (!latest || latest.sceneId === this.location.id && (latest.storyFlowIndex ?? this.flowIndex) === this.flowIndex)
                this.persist();
        }
        this.focused = false;
        this.keys.clear();
        this.state.player.moving = false;
        this.timing?.setPaused(true, this.clockMs);
        this.story.synchronizeClock?.(this);
    }
    focusGained(timestampMs = this.clockMs): void { this.focused = true; this.clockMs = Math.max(this.clockMs, timestampMs); this.timing?.setPaused(this.state.mode !== 'world', this.clockMs); this.story.synchronizeClock?.(this); }
    refreshNearest(): void {
        let nearest: Interactable | null = null;
        let nearestDistance = Infinity;
        if (this.state.mode === 'world') {
            for (const interaction of this.activeInteractions) {
                const candidateDistance = distance(this.state.player, interaction.position);
                if (candidateDistance < interaction.radius && candidateDistance < nearestDistance) {
                    nearest = interaction;
                    nearestDistance = candidateDistance;
                }
            }
        }
        this.state.nearest = nearest;
    }
    /** Ordinary saves checkpoint this scene. Exit/cache reconciliation merges
     * progress while retaining the canonical place and all saved positions. */
    persist(preservePlace = false): void {
        if (this.atOpening) return;
        const s = this.state;
        if (!preservePlace) {
            this.progress.sceneId = this.location.id;
            this.progress.storyFlowIndex = this.flowIndex;
            this.progress.currentVisit = { sections: [...this.sectionsThisVisit], actions: [...this.actionsThisVisit] };
        }
        const previous = this.progress.scenes[this.location.id];
        const sectionIds = previous?.scriptSections;
        const required = this.content.script.sections.filter(section => !section.optional);
        const complete = required.every(section => sectionIds?.includes(section.id));
        this.progress.scenes[this.location.id] = { completedConversation: previous?.completedConversation === true || complete,
            observations: [...s.observations], scriptSections: sectionIds,
            ...(previous?.completedActions ? { completedActions: previous.completedActions } : {}),
            player: this.nav.walkable(s.player) ? { x: s.player.x, y: s.player.y } : undefined };
        if (this.save.save(this.progress, { preservePlace }))
            s.observations = new Set(this.progress.scenes[this.location.id]?.observations ?? s.observations);
    }
    private markActionCompleted(id: string): void {
        this.actionsThisVisit.add(id);
        const scene = this.progress.scenes[this.location.id] ?? { completedConversation: false, observations: [] };
        scene.completedActions = [...new Set([...(scene.completedActions ?? []), id])];
        this.progress.scenes[this.location.id] = scene;
        this.markScriptChanged();
    }
    completeActivity(kind: ActivityKind): void { this.markActionCompleted(`activity:${kind}`); }
    completeScriptSection(id: string, repeatedEntry = false): void {
        this.sectionsThisVisit.add(id);
        if (repeatedEntry) this.markActionCompleted(`repeat:${id}`);
        const scene = this.progress.scenes[this.location.id] ?? { completedConversation: false, observations: [] };
        scene.scriptSections = [...new Set([...(scene.scriptSections ?? []), id])];
        this.progress.scenes[this.location.id] = scene;
        this.markScriptChanged();
        this.persist();
    }
    /** A companion closer to the camera can cover their partner even when the
     * two foot contacts are well apart. Check the upright silhouettes too. */
    private bodiesOverlap(point: Point = this.state.companion): boolean {
        const { player, companion } = this.state;
        const playerScale = actorScale(player), otherScale = perspective(point.y, companion.calibration);
        // The six floor atlases span at most 50.5 logical pixels to either side
        // of the foot pivot through the entire stride (48 at rest).
        if (Math.abs(player.x - point.x) >= 51 * (playerScale + otherScale)) return false;
        const playerHeight = CHARACTERS[player.id].adultHeight * playerScale;
        const otherHeight = CHARACTERS[companion.id].adultHeight * otherScale;
        const sharedHeight = Math.min(player.y, point.y) - Math.max(player.y - playerHeight, point.y - otherHeight);
        return sharedHeight > .55 * Math.min(playerHeight, otherHeight);
    }
    private companionSpace(spacing: number): Point | undefined {
        const { player, companion } = this.state;
        const separation = distance(companion, player);
        const stacked = this.bodiesOverlap();
        const angle = Math.atan2(companion.y - player.y, companion.x - player.x);
        const reachable = [0, .25, -.25, .5, -.5, .75, -.75, 1].map(turn => {
            const radians = angle + turn * Math.PI;
            return this.nav.nearest({
                x: player.x + Math.cos(radians) * spacing * 1.25,
                y: player.y + Math.sin(radians) * spacing * 1.25,
            });
        }).filter(point => this.nav.line(companion, point));
        const clear = stacked ? reachable.filter(point => !this.bodiesOverlap(point)) : [];
        const candidates = clear.length ? clear : reachable.filter(point => distance(point, player) > separation + 4);
        // At the end of a promenade there may be no room farther outward.
        // Yield continuously toward the open side rather than remaining trapped
        // against the boundary inside the player's silhouette.
        const outward = candidates.filter(point => (point.x - companion.x) * (companion.x - player.x)
            + (point.y - companion.y) * (companion.y - player.y) >= 0);
        // Prefer the shortest safe step aside. A narrow lane can offer less
        // room than the ideal gap; use its best reachable clearance instead.
        const outwardRoomy = outward.filter(point => distance(point, player) >= spacing);
        const roomy = outwardRoomy.length ? outwardRoomy : candidates.filter(point => distance(point, player) >= spacing);
        const choices = roomy.length ? roomy : outward.length ? outward : candidates;
        choices.sort((a, b) => roomy.length ? distance(companion, a) - distance(companion, b)
            : distance(b, player) - distance(a, player));
        return choices[0];
    }
    private followCompanion(dt: number): void {
        const { player, companion } = this.state;
        const spacing = 100 * Math.max(actorScale(player), actorScale(companion));
        const separation = distance(companion, player);
        this.followerClock -= dt;
        const close = separation < spacing;
        const destination = companion.path.at(-1);
        const stacked = !player.moving && this.bodiesOverlap();
        const walkingAway = destination && (destination.x - companion.x) * (companion.x - player.x)
            + (destination.y - companion.y) * (companion.y - player.y) >= 0;

        // A follower must also yield when the player walks towards them. Merely
        // stopping the follower allowed the player to stop inside their body.
        if ((stacked && (!destination || this.bodiesOverlap(destination)) && this.followerClock <= 0)
            || close && (this.followerClock <= 0 || (destination && !walkingAway))) {
            const point = this.companionSpace(spacing);
            companion.path = point ? [point] : [];
            this.followerClock = .35;
        } else if (!stacked && separation > spacing + 20 && this.followerClock <= 0) {
            companion.path = this.nav.path(companion, player);
            this.followerClock = .35;
        }
        // Keep pace alongside a walking partner inside the comfort band. Cutting
        // the route on every crossing made the follower repeatedly stop and start.
        if (!stacked && separation >= spacing && separation <= spacing + 20 && (!player.moving || walkingAway)) {
            companion.path = [];
            this.followerClock = 0;
        }
        const hadPath = companion.path.length > 0;
        if (followPath(companion, dt, (point, x, y) => this.nav.slide(point, x, y)) && hadPath)
            this.followerClock = 0;
    }
    tick(delta: number, timestampMs?: number): void {
        this.clockMs = timestampMs === undefined ? this.clockMs + Math.max(0, delta) : Math.max(this.clockMs, timestampMs);
        this.timing?.setPaused(!this.focused || this.state.mode !== 'world' || this.isTransitioning, this.clockMs);
        if (!this.focused) return;
        const dt = Math.min(.05, Math.max(0, delta / 1000));
        if (this.transfer) {
            this.updateTransfer(dt);
            return;
        }
        const s = this.state;
        if (s.mode === 'journey' || s.mode === 'title')
            return;
        s.elapsed += dt;
        for (const actor of this.actors) actor.settleTime = Math.max(0, actor.settleTime - dt);
        if (this.interlude) {
            this.interlude.update(Math.max(0, Math.min(delta, 100)));
            const line = this.interlude.line;
            if (line) s.revealed = Math.min(Array.from(line.text).length, s.revealed + dt * 100);
            this.finishInterlude();
            return;
        }
        updateSupportingPresentation(this.supporting, dt);
        updateEffects(this.scriptPresentation.effects, dt * 1000);
        const activityHandled = this.story.update?.(this, dt) ?? false;
        if (s.mode === 'dialogue') {
            const l = this.line;
            if (l)
                s.revealed = Math.min(Array.from(l.text).length, s.revealed + dt * 100);
            return;
        }
        if (this.activitySession) {
            this.activitySession.update(this, Math.min(.25, Math.max(0, delta / 1000)));
            this.refreshNearest();
            return;
        }
        if (activityHandled) {
            this.refreshNearest();
            return;
        }
        if (s.stage === 'seating' || s.stage === 'leaving') {
            const a = followPath(s.player, dt), b = followPath(s.companion, dt);
            if (s.stage === 'seating') {
                if (a) { s.player.pose = 'sit'; s.player.direction = 'right'; }
                if (b) { s.companion.pose = 'sit'; s.companion.direction = 'left'; }
            }
            if (a && b) {
                if (s.stage === 'seating') {
                    s.stage = 'conversation';
                    s.mode = 'dialogue';
                    this.keys.clear();
                }
                else {
                    s.stage = 'together';
                    s.player.pose = 'idle';
                    s.companion.pose = 'idle';
                    releaseEffect(this.scriptPresentation.effects, 'beers');
                    face(s.companion, s.player);
                    this.persist();
                    const pending = this.afterStanding;
                    this.afterStanding = null;
                    if (pending) this.navigate(pending.point, pending.id);
                }
            }
            return;
        }
        const dx = Number(this.keys.has('d') || this.keys.has('arrowright')) - Number(this.keys.has('a') || this.keys.has('arrowleft'));
        const dy = Number(this.keys.has('s') || this.keys.has('arrowdown')) - Number(this.keys.has('w') || this.keys.has('arrowup'));
        const p = s.player, before = { x: p.x, y: p.y }, wasMoving = p.moving;
        if (dx || dy) {
            p.path = [];
            this.pending = null;
            s.target = null;
            walkDirection(p, dx, dy, dt, (point, x, y) => this.nav.slide(point, x, y));
        }
        else
            followPath(p, dt, (q, x, y) => this.nav.slide(q, x, y));
        const travelled = distance(p, before) > .01;
        if (travelled) this.endStationaryUse();
        if (!p.moving && (wasMoving || travelled)) this.persist();
        if (!p.path.length)
            s.target = null;
        if (this.pending) {
            const h = this.activeInteractions.find(x => x.id === this.pending);
            if (h && distance(p, h.position) < Math.min(h.radius - 5, h.id === 'enrico' ? 110 : 58)) {
                this.pending = null;
                this.activate(h.id);
                return;
            }
        }
        if (this.content.companion && s.stage === 'together' && this.content.activity !== 'canoe'
            && s.player.pose !== 'sit' && s.companion.pose !== 'sit'
            && this.scriptPresentation.effects.icecream !== 'in-use' && !this.couchAfterGame) {
            this.followCompanion(dt);
        }
        this.refreshNearest();
    }
    snapshot() {
        const s = this.state;
        const scale = actorScale(s.player);
        return {
            storyFlowIndex: this.flowIndex, route: this.routeStop ? { ...this.routeStop } : undefined,
            interlude: this.interlude?.snapshot() ?? null,
            script: this.story.snapshot?.(this), scriptRevision: this.scriptRevision,
            supporting: supportingSnapshot(this.supporting),
            mealPresentation: this.content.activity === 'seated-meal' ? mealSnapshot(this.scriptPresentation) : undefined,
            scriptPresentation: { ...this.scriptPresentation, meal: { ...this.scriptPresentation.meal },
                effects: { ...this.scriptPresentation.effects },
                reading: this.scriptPresentation.effects.book === 'in-use',
                icecream: this.scriptPresentation.effects.icecream === 'in-use',
                phone: this.scriptPresentation.effects.phone === 'in-use',
                ...(this.scriptPresentation.timelapse ? { timelapse: { ...this.scriptPresentation.timelapse } } : {}),
                ...(this.scriptPresentation.sushiSteal ? { sushiSteal: { ...this.scriptPresentation.sushiSteal } } : {}) },
            timing: this.timing?.snapshot() ?? null, activityBest: this.activityBest, activityContact: this.activityContact,
            fade: this.fade, activityReturning: this.activityReturning,
            couchAfterGame: this.couchAfterGame,
            activityDialogue: this.activityLine ? { ...this.activityLine } : undefined,
            journey: { ...this.journey }, reviewMode: this.reviewMode,
            coast: { ...this.coast, surf: { ...this.coast.surf }, wind: { ...this.coast.wind } },
            activity: { ...this.activity }, scene: this.location.id, mode: s.mode, stage: s.stage,
            sequence: s.sequence, line: s.lineIndex, revealed: Math.floor(s.revealed),
            player: { id: s.player.id, x: s.player.x, y: s.player.y, direction: s.player.direction,
                pose: s.player.pose, scale, height: scale * (s.player.id === 'nur' ? 208 : 222) },
            companion: { id: s.companion.id, x: s.companion.x, y: s.companion.y, pose: s.companion.pose },
            memories: [...this.progress.memories],
            visited: [...this.progress.visited], observations: [...s.observations],
            nearest: s.nearest?.id, actorCount: this.actors.length,
            walkDistance: s.player.walkDistance, transitioning: this.isTransitioning,
        };
    }
}
