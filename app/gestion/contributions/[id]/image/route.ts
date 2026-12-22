import { may } from '../../../../../core/rights.ts';
import { reviewPicture } from '../../../../../db/review.ts';
import { database, visitor } from '../../../../server.ts';

/** Not public yet: only the person in charge sees it before accepting. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!may(await visitor(), 'judge_work') || !/^[1-9]\d{0,14}$/.test(id)) return new Response(null, { status: 404 });
  const picture = await reviewPicture(await database(), Number(id));
  if (!picture) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(picture), { headers: { 'content-type': 'image/webp', 'cache-control': 'private, no-store' } });
}
