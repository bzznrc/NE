/** Shared between the publisher and browser. The answer stays out of the site. */
export function groupName(value: string) {
  return value.trim().toLowerCase();
}

export async function wrappingKey(name: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(groupName(name)),
    'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600_000, salt },
    material, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey']);
}
