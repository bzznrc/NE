/** The script and tools retain the project's stable technical name. */
export const GAME_NAME = 'NE';
export const PLAYER_TITLE = 'Nur & Enrico';
export const GAME_SLUG = 'ne';
export const SAVE_KEY = `${GAME_SLUG}.v06`;
export const SCRIPT_SCHEMA = `${GAME_SLUG}/dialogue-script/v1`;

/** Both Vite and portable export render the same host document. */
export function applyIdentity(template: string): string {
  return template.replaceAll('__GAME_NAME__', PLAYER_TITLE.replaceAll('&', '&amp;'));
}
