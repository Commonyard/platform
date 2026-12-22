import { inflateRawSync } from 'node:zlib';

/**
 * Reads one file from a small zip archive, or null if it is not there.
 * The archive comes from strangers: every position is checked, and the result can never exceed `max` bytes.
 */
export function readFromZip(zip: Buffer, name: string, max: number): Buffer | null {
  try {
    // The end of the archive says where its table of contents is.
    let end = zip.length - 22;
    while (end >= 0 && zip.readUInt32LE(end) !== 0x06054b50) end--;
    if (end < 0) return null;
    let at = zip.readUInt32LE(end + 16);
    for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
      if (zip.readUInt32LE(at) !== 0x02014b50) return null;
      const method = zip.readUInt16LE(at + 10);
      const packed = zip.readUInt32LE(at + 20);
      const nameLength = zip.readUInt16LE(at + 28);
      const start = zip.readUInt32LE(at + 42);
      if (zip.toString('utf8', at + 46, at + 46 + nameLength) === name) {
        const data = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
        if (data + packed > zip.length) return null;
        const content = zip.subarray(data, data + packed);
        if (method === 0) return content.length <= max ? Buffer.from(content) : null;
        return method === 8 ? inflateRawSync(content, { maxOutputLength: max }) : null;
      }
      at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    }
    return null;
  } catch {
    return null; // damaged or dishonest archive
  }
}
