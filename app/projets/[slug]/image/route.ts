import { projectCover } from '../../../../db/reading.ts';
import { database } from '../../../server.ts';

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const cover = await projectCover(await database(), (await params).slug);
  if (!cover) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(cover), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=300' } });
}
