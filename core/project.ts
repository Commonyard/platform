export type NewProject = { name: string; slug: string; purpose: string };
export type ProjectProblem = 'name' | 'purpose';

/** "Paris en 3D" becomes "paris-en-3d". */
export const slugOf = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');

const line = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

export function readPurpose(value: unknown): string | null {
  const purpose = line(value);
  return purpose && purpose.length <= 300 ? purpose : null;
}

export function readProject(input: { name: unknown; purpose: unknown }): { ok: true; project: NewProject } | { ok: false; problems: ProjectProblem[] } {
  const name = line(input.name);
  const slug = slugOf(name);
  const purpose = readPurpose(input.purpose);
  const problems: ProjectProblem[] = [];
  if (!slug || name.length > 80) problems.push('name'); // the address and the repository are made from the name
  if (!purpose) problems.push('purpose');
  return problems.length ? { ok: false, problems } : { ok: true, project: { name, slug, purpose: purpose! } };
}
