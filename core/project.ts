export type NewProject = { name: string; slug: string; purpose: string; rules: string };
export type ProjectProblem = 'name' | 'slug' | 'purpose' | 'rules';

/** "Paris en 3D" becomes "paris-en-3d". */
export const slugOf = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '');

export function readProject(input: { name: unknown; slug: unknown; purpose: unknown; rules: unknown }): { ok: true; project: NewProject } | { ok: false; problems: ProjectProblem[] } {
  const line = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
  const name = line(input.name);
  const project = {
    name, slug: slugOf(line(input.slug) || name), purpose: line(input.purpose),
    rules: typeof input.rules === 'string' ? input.rules.replaceAll('\r\n', '\n').trim() : '',
  };
  const problems: ProjectProblem[] = [];
  if (!name || name.length > 80) problems.push('name');
  if (!project.slug) problems.push('slug');
  if (!project.purpose || project.purpose.length > 300) problems.push('purpose');
  if (project.rules.length > 5000) problems.push('rules');
  return problems.length ? { ok: false, problems } : { ok: true, project };
}
