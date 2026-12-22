import sharp from 'sharp';

/** Draws the picture again, so that nothing but its pixels is kept. Null if it is not a usable picture. */
export async function cleanPicture(data: Buffer | Uint8Array): Promise<Buffer | null> {
  try {
    const image = sharp(data, { limitInputPixels: 40_000_000, failOn: 'error', animated: false });
    const { format } = await image.metadata();
    // SVG files and others can hold instructions: only accept photographs and drawings made of pixels.
    if (!format || !['png', 'jpeg', 'webp'].includes(format)) return null;
    for (const quality of [84, 60, 35]) {
      const clean = await image.clone().rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality }).toBuffer();
      if (clean.length <= 500_000) return clean;
    }
    return null;
  } catch {
    return null;
  }
}
