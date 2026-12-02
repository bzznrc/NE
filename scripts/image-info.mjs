import fs from 'node:fs';

/** Read canvas dimensions without assuming every lossless image is a PNG. */
export function imageInfo(fileOrBytes) {
  const bytes = typeof fileOrBytes === 'string' || fileOrBytes instanceof URL ? fs.readFileSync(fileOrBytes) : fileOrBytes;
  if (bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])))
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), mime: 'image/png' };
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') {
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const kind = bytes.toString('ascii', offset, offset + 4), size = bytes.readUInt32LE(offset + 4), data = offset + 8;
      if (kind === 'VP8X') return { width: bytes.readUIntLE(data + 4, 3) + 1, height: bytes.readUIntLE(data + 7, 3) + 1, mime: 'image/webp' };
      if (kind === 'VP8L' && bytes[data] === 47) {
        const dimensions = bytes.readUInt32LE(data + 1);
        return { width: (dimensions & 16383) + 1, height: (dimensions >>> 14 & 16383) + 1, mime: 'image/webp' };
      }
      offset = data + size + size % 2;
    }
  }
  throw new Error('Unsupported or invalid lossless runtime image.');
}
