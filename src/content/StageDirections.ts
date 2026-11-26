import type { Game } from '../core/Game';
import { coastParking } from '../activities/settings';

/** Bottom/table contact pins, shared by interaction movement and prop rendering.
 * The existing walking polygon remains the authority for the actor's feet. */
export const UNPACKING_CONTACTS = {
    approach: { x: 790, y: 900 },
    keepsakes: [{ x: 650, y: 787 }, { x: 665, y: 810 }, { x: 685, y: 820 }],
    photograph: { x: 685, y: 787 },
    frameWidth: 28,
    frameHeight: 24,
} as const;

/** The existing bounded water presentation, separate from script wording. */
export function startWaterRide(game: Game, phase: 'surf' | 'windsurf'): void {
    const config = game.content.coast;
    if (!config) return;
    if (game.coast.phase === 'beach') {
        Object.assign(game.coast.surf, config.surfSpawn);
        Object.assign(game.coast.wind, config.windSpawn);
    }
    game.coast.phase = phase;
    game.stop();
    const rider = phase === 'surf' ? game.coast.surf : game.coast.wind;
    const waiting = phase === 'surf' ? game.coast.wind : game.coast.surf;
    Object.assign(rider, phase === 'surf' ? config.surfSpawn : config.windSpawn);
    Object.assign(waiting, coastParking[phase]);
    waiting.moving = false;
    const protagonist = phase === 'surf' ? 'nur' : 'enrico';
    if (game.state.player.id !== protagonist) {
        const previous = game.state.player;
        game.state.player = game.state.companion;
        game.state.companion = previous;
    }
    for (const actor of game.actors) actor.pose = 'idle';
    game.startActivity(phase);
    game.markScriptChanged();
    game.refreshNearest();
}

export function returnToShore(game: Game): void {
    const config = game.content.coast;
    if (!config) return;
    game.clearActivity();
    game.coast.phase = 'beach';
    if (game.state.player.id !== 'nur') {
        const previous = game.state.player;
        game.state.player = game.state.companion;
        game.state.companion = previous;
    }
    Object.assign(game.state.player, config.shoreReturn);
    Object.assign(game.state.companion, config.companionReturn);
    for (const actor of game.actors) actor.pose = 'idle';
    game.markScriptChanged();
    game.persist();
    game.refreshNearest();
}
