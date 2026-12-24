import type { SceneEffects } from '../systems/SceneEffects';

export interface Point {
    x: number;
    y: number;
}
export interface Rect extends Point {
    w: number;
    h: number;
}
export type Direction = 'left' | 'right';
export type ActorPose = 'idle' | 'walk' | 'sit';
export type Stage = 'arrive' | 'take-seat' | 'seating' | 'conversation' | 'together' | 'leaving' | 'complete' | 'exploring';
export type Mode = 'title' | 'world' | 'dialogue' | 'journey';
export interface Actor extends Point {
    readonly id: 'nur' | 'enrico';
    direction: Direction;
    pose: ActorPose;
    path: Point[];
    calibration?: import('../systems/SceneScale').SceneCalibration;
    walkDistance: number;
    moving: boolean;
    speed: number;
    pace: number;
    settleTime: number;
}
export interface DialogueLine {
    speaker: string;
    text: string;
    delivery?: string;
}
export type MealPhase = 'idle' | 'phone-pass' | 'phone-use' | 'care' | 'eat' | 'drink' | 'look';
export interface ScriptBeatStaging {
    cue?: string;
    actor?: string;
    meal?: MealPhase;
    duration_ms?: number;
}
export interface ScriptDialogueBeat extends DialogueLine { type: 'dialogue'; stage?: ScriptBeatStaging; entry_only?: true }
export type ScriptValue = string | number | boolean | ScriptValue[] | { [key: string]: ScriptValue };
export type ReviewStatus = 'approved' | 'provisional' | 'wip' | 'tbd';
export interface ScriptDirectionBeat {
    type: 'direction';
    text: string;
    optional?: boolean;
    action?: string;
    action_options?: Record<string, ScriptValue>;
}
export type ScriptBeat = ScriptDialogueBeat | ScriptDirectionBeat;
export interface ScriptSection {
    id: string;
    title: string;
    optional: boolean;
    trigger: 'entry' | 'action' | 'exit';
    interactions: string[];
    memory_ids: string[];
    beats: ScriptBeat[];
    review_status?: ReviewStatus;
    gameplay?: Record<string, ScriptValue>;
    gameplay_note?: string;
    narrative_timing?: string;
}
export interface RuntimeScript {
    id: string;
    runtime_id: string;
    number: number;
    title: string;
    sections: ScriptSection[];
    activity_completion?: {
        kind: 'platformer' | 'climb';
        dialogue?: DialogueLine;
    };
    gameplay?: Record<string, ScriptValue>;
    gameplay_note?: string;
}
export interface ScriptAct { id: string; title: string; scenes: RuntimeScript[] }
export type ScriptFlowStep = { type: 'scene'; runtime_id: string; sections: string[]; visit?: string; note?: string }
    | { type: 'interlude'; id: string };
export interface ScriptInterlude {
    id: string;
    title: string;
    kind: string;
    review_status: ReviewStatus;
    introduction: string;
    beats: ScriptBeat[];
}
export interface ScriptDocument {
    schema: string;
    title: string;
    script: string;
    description: string;
    source_note: string;
    fields: Record<string, string>;
    acts: ScriptAct[];
    editorial_notes: string[];
    story_flow: ScriptFlowStep[];
    interludes: ScriptInterlude[];
    revision: string;
}
export interface DirectionRecord {
    sectionId: string;
    beatIndex: number;
    text: string;
    action: string;
    status: 'enacted' | 'preserved-gap';
    detail?: string;
}
export interface ScriptPresentation {
    effects: SceneEffects;
    phoneCall?: boolean;
    tableau?: string;
    serious?: boolean;
    caption?: string;
    pointing?: boolean;
    passage?: { elapsedMs: number; durationMs: number } & (
        { kind: 'montage' | 'hanoi' } | { kind: 'ending'; title: string; holdMs: number });
    photo?: { id: string; index: number; count: number; year?: string; elapsedMs: number };
    reactionPortrait?: 'nurFacepalm';
    readingPhase?: 'opening' | 'reading' | 'closing';
    readingElapsedMs?: number;
    readingDurationMs?: number;
    sushiSteal?: { elapsedMs: number; durationMs: number };
    timelapse?: { frame: number; elapsedMs: number; durationMs: number; active: boolean };
    canoe?: import('../content/StageDirections').CanoeCrossing;
    meal: { phase: MealPhase; elapsedMs: number; durationMs: number; speaker: string };
}
export interface DialogueSequence {
    id: string;
    title: string;
    optional: boolean;
    beats: ScriptBeat[];
    lines: DialogueLine[];
}
export type ActionIcon = 'chat' | 'phone' | 'read' | 'dinner' | 'pan' | 'gamepad' | 'climb' | 'paddle' | 'surf' | 'windsurf';
export interface Interactable {
    id: string;
    label: string;
    position: Point;
    radius: number;
    hit: Rect;
    action: string;
    target?: string;
    sequence?: string;
    memoryId?: string;
    marker: Point;
    icon: ActionIcon | 'previous' | 'next';
    markerKind: 'choice' | 'activity' | 'chat' | '<' | '>';
    partnerPosition?: Point;
    buttonOnly?: boolean;
}
export interface Prop {
    id: string;
    asset: string;
    x: number;
    y: number;
    w: number;
    h: number;
    depth: number;
}
export interface Memory {
    id: string;
    title: string;
    subtitle: string;
    caption: string;
    asset: string;
    placeholder: boolean;
}
export interface LocationDefinition {
    calibration?: import('../systems/SceneScale').SceneCalibration;
    lightPoints?: number[][];
    id: string;
    worldId: string;
    title: string;
    subtitle: string;
    date: string;
    width: number;
    height: number;
    background: string;
    walkArea: Point[];
    obstacles: Rect[];
    props: Prop[];
    interactions: Interactable[];
    spawn: Point;
    companionSpawn: Point;
    seats: {
        nur: Point;
        enrico: Point;
    };
    stand: {
        nur: Point;
        enrico: Point;
    };
    exit: Point;
}
export interface SceneProgress {
    completedConversation: boolean;
    observations: string[];
    player?: Point;
    /** Sections completed across all visits to this scene. */
    scriptSections?: string[];
    /** Choices whose completion is separate from the authored section, e.g. game success. */
    completedActions?: string[];
}
export interface SaveData {
    version: 6;
    /** A confirmed new game starts a new generation of the same save slot. */
    generation?: number;
    sceneId: string;
    visited: string[];
    memories: string[];
    scenes: Record<string, SceneProgress>;
    activityBests?: Partial<Record<'platformer' | 'climb' | 'canoe' | 'surf' | 'windsurf', number>>;
    /** Script route position distinguishes two visits to the same Vonder setting. */
    storyFlowIndex?: number;
    /** Choices used on this particular visit, separate from the lifetime history. */
    currentVisit?: { sections: string[]; actions: string[]; pendingReturnLine?: true; photo?: string };
    completedInterludes?: string[];
}
export interface StoryScript {
    load?(g: import('./Game').Game): void;
    enter?(g: import('./Game').Game, photoId?: string): void;
    currentLine?(g: import('./Game').Game): DialogueLine | undefined;
    begin?(g: import('./Game').Game, id: string): void;
    leave(g: import('./Game').Game): void;
    advance?(g: import('./Game').Game): void;
    snapshot?(g: import('./Game').Game): unknown;
    synchronizeClock?(g: import('./Game').Game): void;
    update?(g: import('./Game').Game, dt: number): boolean;
    navigate?(g: import('./Game').Game, point: Point, interactionId?: string): boolean;
    action?(g: import('./Game').Game): boolean;
    enabled(g: import('./Game').Game, id: string): boolean;
    interact(g: import('./Game').Game, id: string): void;
}
export interface SceneContent {
    script: RuntimeScript;
    activity?: 'seated-meal' | 'canoe' | 'coast';
    fixedSeating?: boolean;
    coast?: {
        waterArea: Point[];
        surfSpawn: Point;
        windSpawn: Point;
    };
    location: LocationDefinition;
    protagonist: 'nur' | 'enrico';
    companion: boolean;
    introduction: string;
    objective: string;
    dialogues: Record<string, DialogueSequence>;
    memories: Memory[];
    observations: Record<string, boolean>;
    story: StoryScript;
    nextScene?: string;
    phase: string;
    previewNote?: string;
}
export type SceneDefinition = Omit<SceneContent, 'story' | 'dialogues' | 'script' | 'introduction' | 'objective' | 'phase'>;
export interface GameState {
    mode: Mode;
    stage: Stage;
    player: Actor;
    companion: Actor;
    elapsed: number;
    sequence: string;
    lineIndex: number;
    revealed: number;
    nearest: Interactable | null;
    hoveredAction?: string;
    target: Point | null;
    observations: Set<string>;
    debug: boolean;
    scaleGuide: boolean;
}
export type Assets = Record<string, HTMLImageElement>;
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const inRect = (p: Point, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export interface CoastState {
    phase: 'beach' | 'surf' | 'windsurf';
    position: Point;
    elapsed: number;
}

