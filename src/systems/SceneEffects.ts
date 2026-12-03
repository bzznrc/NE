export const SCENE_EFFECT_FADE_MS = 3000;

type SceneEffect = 'beers' | 'phone' | 'icecream' | 'book' | 'motes' | 'seasons' | 'wasp' | 'television';
/** A prop stays visible in use. Only its owner can release it to the scene and
 * start the cleanup clock. Taken-away objects need no world-space fade. */
export type SceneEffects<Key extends string = SceneEffect> = Partial<Record<Key, 'in-use' | number>>;

export function holdEffect<Key extends string>(effects: SceneEffects<Key>, effect: Key): void {
    effects[effect] = 'in-use';
}

export function releaseEffect<Key extends string>(effects: SceneEffects<Key>, effect: Key): void {
    if (effects[effect] === 'in-use') effects[effect] = SCENE_EFFECT_FADE_MS;
}

export function updateEffects<Key extends string>(effects: SceneEffects<Key>, elapsedMs: number): void {
    for (const effect of Object.keys(effects) as Key[]) {
        const remaining = effects[effect];
        if (typeof remaining !== 'number') continue;
        if (remaining <= elapsedMs) delete effects[effect];
        else effects[effect] = remaining - elapsedMs;
    }
}

export function effectOpacity<Key extends string>(effects: SceneEffects<Key>, effect: Key): number {
    const remaining = effects[effect];
    if (typeof remaining !== 'number') return remaining === 'in-use' ? 1 : 0;
    const progress = remaining / SCENE_EFFECT_FADE_MS;
    return progress * progress * (3 - 2 * progress);
}
