/** Illustrated sequences in display order. Each ID is also the asset filename. */
export const PHOTO_DISSOLVE_MS = 650;
export const photoGroups = {
  sirmione: ['lake-garda-2019'],
  windsor: ['windsor-drinks', 'windsor-call'],
  turin: ['turin-switch'],
  wembley: ['wembley-stadium'],
  'vonder-kitchen': ['vonder-kitchen'],
  'vonder-friends': ['vonder-group'],
  castle: ['castle-friends'],
  osaka: ['osaka-2024', 'osaka-2025', 'osaka-2026'],
} as const;
export type PhotoGroup = keyof typeof photoGroups;

/** Only the illustrated exports under public/assets/memories can ship. */
export const approvedPhotos = Object.fromEntries(
  Object.values(photoGroups).flat().map(id => [id, `assets/memories/${id}.png`])
);
