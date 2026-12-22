import { createHmac, timingSafeEqual } from 'node:crypto';

const MAX_SIZE = 5_000_000;

/**
 * GitHub calls the site when something happens. The signature proves that the message comes from GitHub.
 * We only keep the number of the repository: the site then goes and reads the truth by itself.
 */
export function readMessage(body: Buffer, signature: string | null, secret: string): { ok: false } | { ok: true; repoId: number | null } {
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const received = Buffer.from(signature ?? '');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return { ok: false };
  try {
    const id = (JSON.parse(body.toString('utf8')) as { repository?: { id?: unknown } } | null)?.repository?.id;
    return { ok: true, repoId: Number.isSafeInteger(id) ? id as number : null };
  } catch {
    return { ok: true, repoId: null };
  }
}

/** Reads what was sent, and stops as soon as it is too long. */
export async function readBody(stream: ReadableStream<Uint8Array> | null, max = MAX_SIZE): Promise<Buffer | null> {
  if (!stream) return Buffer.alloc(0);
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts);
    size += value.length;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
}
