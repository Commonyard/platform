import { taskPicture } from '../../../../../../db/review.ts';
import { database } from '../../../../../server.ts';

export async function GET(_: Request, { params }: { params: Promise<{ slug: string; number: string }> }) {
  const { slug, number } = await params;
  const picture = /^[1-9]\d{0,6}$/.test(number) ? await taskPicture(await database(), slug, Number(number)) : null;
  if (!picture) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(picture), { headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=300' } });
}
