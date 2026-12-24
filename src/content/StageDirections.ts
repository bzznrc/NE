import type { Game } from '../core/Game';
import { face } from '../actors/Actor';

export interface CanoeCrossing {
    progress: number;
    target: number;
    elapsed: number;
    strokes: { nur: number; enrico: number };
    frantic: boolean;
}

export function startCrossing(game: Game): void {
    game.scriptPresentation.canoe = {
        progress: 0, target: 0, elapsed: 0,
        strokes: { nur: -10, enrico: -10 }, frantic: false,
    };
    game.state.player.direction = 'right';
    game.notice('Tap the left paddle for Nur or the right paddle for Enrico.');
}

/** Paddle keys are independent of dialogue advance. Either seat can carry the crossing. */
export function paddleCanoe(game: Game, key: string, repeat: boolean): boolean {
    if ((key !== 'a' && key !== 'l') || game.content.activity !== 'canoe') return false;
    if (!repeat && game.state.mode === 'world' && game.story.enabled(game, 'view')) game.activate('view');
    const crossing = game.scriptPresentation.canoe;
    if (!crossing || game.state.mode !== 'dialogue') return false;
    if (!repeat) strokeCanoe(crossing, key === 'a' ? 'enrico' : 'nur');
    return true;
}

export function strokeCanoe(crossing: CanoeCrossing, who: keyof CanoeCrossing['strokes']): void {
    crossing.strokes[who] = crossing.elapsed;
    crossing.target = Math.min(1, crossing.target + (crossing.frantic ? .085 : .052));
}

export function advanceCrossing(game: Game, dt: number, leaving: boolean): boolean {
    const crossing = game.scriptPresentation.canoe;
    if (!crossing) return false;
    crossing.elapsed += dt;
    // Let the dialogue set the pace. Reserve the last bend for their getaway.
    const limit = leaving ? 1 : .72;
    const drift = leaving ? .17 : crossing.frantic ? .026 : .01;
    crossing.target = Math.min(1, crossing.target + drift * dt);
    const ahead = Math.min(crossing.target, limit) - crossing.progress;
    crossing.progress += Math.min(ahead, .23 * dt, ahead * (1 - Math.exp(-4 * dt)));
    if (leaving && 1 - crossing.progress < .001) crossing.progress = 1;
    const t = crossing.progress;
    const player = game.state.player;
    // Both endpoints and the shallow arc are inside the lake's calibrated water plane.
    player.x = game.location.spawn.x + 520 * t;
    player.y = game.location.spawn.y - 62 * Math.sin(t * Math.PI) - 8 * t;
    return t === 1;
}

export const rideDuration = 4.8;

export function startWaterRide(game: Game, phase: 'surf' | 'windsurf'): void {
    const config = game.content.coast;
    if (!config) return;
    game.stop();
    game.coast.phase = phase;
    game.coast.elapsed = 0;
    game.coast.position = { ...(phase === 'surf' ? config.surfSpawn : config.windSpawn) };
    const observer = game.actors.find(actor => actor.id === (phase === 'surf' ? 'enrico' : 'nur'));
    if (observer) face(observer, game.coast.position);
}

export function advanceRide(game: Game, dt: number): boolean {
    const coast = game.coast;
    if (coast.phase === 'beach') return false;
    coast.elapsed = Math.min(rideDuration, coast.elapsed + dt);
    const t = coast.elapsed / rideDuration;
    const glide = t * t * (3 - 2 * t);
    const surfing = coast.phase === 'surf';
    const config = game.content.coast!;
    const start = surfing ? config.surfSpawn : config.windSpawn;
    coast.position.x = start.x + (surfing ? 280 : -250) * glide;
    coast.position.y = start.y + (surfing ? 50 : 42) * glide - Math.sin(Math.PI * glide) * (surfing ? 13 : 7);
    if (t < 1) return false;
    coast.phase = 'beach';
    game.stop();
    return true;
}
