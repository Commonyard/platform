import { MAX_BRIEF } from './brief.ts';

export type NewTask = { number: number; title: string; brief: string };
export type Import = { ok: true; tasks: NewTask[] } | { ok: false; problems: string[] };

export const MAX_TASKS = 500;
const clean = (value: unknown) => (typeof value === 'string' ? value.replaceAll('\r\n', '\n').trim() : '');

/** Reads a list of tasks written as JSON. One mistake refuses the whole list. */
export function readTasks(text: string): Import {
  let list: unknown;
  try {
    list = JSON.parse(text);
  } catch {
    return { ok: false, problems: ["Le fichier n'est pas du JSON valide."] };
  }
  if (!Array.isArray(list) || list.length === 0) return { ok: false, problems: ['Il faut une liste avec au moins une tâche.'] };
  if (list.length > MAX_TASKS) return { ok: false, problems: [`Pas plus de ${MAX_TASKS} tâches à la fois.`] };

  const problems: string[] = [];
  const seen = new Set<number>();
  const tasks = list.map((item: unknown, index): NewTask => {
    const { number, title, brief } = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    const task = { number: Number.isSafeInteger(number) ? (number as number) : 0, title: clean(title), brief: clean(brief) };
    const problem = (message: string) => problems.push(`Ligne ${index + 1} : ${message}`);
    if (task.number < 1 || task.number > 1_000_000) problem('"number" doit être un nombre entier à partir de 1.');
    else if (seen.has(task.number)) problem(`le numéro ${task.number} est déjà utilisé.`);
    seen.add(task.number);
    if (!task.title || task.title.length > 120 || task.title.includes('\n')) problem('"title" doit faire 1 à 120 caractères, sur une ligne.');
    if (!task.brief || task.brief.length > MAX_BRIEF) problem(`"brief" doit faire 1 à ${MAX_BRIEF} caractères.`);
    return task;
  });
  return problems.length ? { ok: false, problems } : { ok: true, tasks };
}
