/** Only approved, player-facing photos belong here. Keys are editorial
 * slots, never new rewards or save IDs. Paths are relative to public/. */
export const photoGroups = {
  // Sirmione only. The author will choose a display photo or illustration.
  'modena-evenings': ['lake-garda-2019'],
  'vonder-birthday': ['vonder-group'],
  'osaka-table-memory': ['osaka-2024', 'osaka-2025', 'osaka-2026'],
} as const;
type Slot = (typeof photoGroups)[keyof typeof photoGroups][number];
export const approvedPhotos: Partial<Record<Slot, string>> = {};

export function photoSequence(memory: keyof typeof photoGroups) {
  const paths = new Set<string>();
  return photoGroups[memory].filter(id => {
    const path = approvedPhotos[id];
    if (!path || paths.has(path)) return false;
    paths.add(path);
    return true;
  });
}
