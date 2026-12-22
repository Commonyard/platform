/** Next.js calls this once, when the server starts. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return;
  const { database, demo, github } = await import('./app/settings.ts');
  if (demo === 'public') return; // nothing ever changes there
  if (!demo && !process.env.DATABASE_URL) return;
  const started = globalThis as { commonyardLoop?: true };
  if (started.commonyardLoop) return;
  started.commonyardLoop = true;
  const { startLoop } = await import('./worker/loop.ts');
  startLoop(database, await github());
}
