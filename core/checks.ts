// GitHub Actions. A result sent by any other app is ignored.
const ACTIONS_APP = 15368;

export type CheckRun = {
  id: number;
  name: string;
  appId: number | null;
  status: string;
  conclusion: string | null;
};
export type Verdict = { state: 'waiting' | 'passed' } | { state: 'failed'; names: string[] };

/** Reads the results of one version of the code. Every required check must have succeeded. */
export function verdict(required: string[], runs: CheckRun[]): Verdict {
  if (required.length === 0) throw new Error('a project must have at least one required check');
  const failed: string[] = [];
  let waiting = false;
  for (const name of required) {
    const latest = runs.filter((r) => r.name === name && r.appId === ACTIONS_APP).sort((a, b) => b.id - a.id)[0];
    if (!latest || latest.status !== 'completed') waiting = true;
    else if (latest.conclusion !== 'success') failed.push(name);
  }
  if (failed.length) return { state: 'failed', names: failed };
  return { state: waiting ? 'waiting' : 'passed' };
}
