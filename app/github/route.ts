import { after } from 'next/server';
import { readBody, readMessage } from '../../github/message.ts';
import { heard } from '../../worker/keep-up.ts';
import { database, demo, github } from '../settings.ts';

const answer = (status: number) => new Response(null, { status });

/** GitHub calls this address when a pull request, a check or an access changes. */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (demo || !secret) return answer(404);
  const body = await readBody(request.body);
  if (!body) return answer(413);
  const message = readMessage(body, request.headers.get('x-hub-signature-256'), secret);
  if (!message.ok) return answer(401);
  const { repoId } = message;
  if (repoId !== null) {
    // GitHub only waits ten seconds: say yes first, work next.
    after(async () => {
      try {
        const g = await github();
        if (g) await heard(await database(), g, repoId);
      } catch (error) {
        console.error('a message from GitHub:', (error as Error).message);
      }
    });
  }
  return answer(202);
}
