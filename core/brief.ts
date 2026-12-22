import { codeLine } from './code.ts';

export const MAX_BRIEF = 2000;

export type Work = {
  project: string;
  repository: string; // "Commonyard/paris-3d"
  task: { number: number; title: string; brief: string };
  code: string;
};

/** The exact text sent to Claude. The page shows this and nothing else. */
export function brief({ project, task, code }: Work): string {
  return `Projet : ${project}
Tâche ${task.number} : ${task.title}

${task.brief}

Suis les règles du fichier CLAUDE.md. Fais seulement cette tâche.
Quand c'est terminé, ouvre une pull request vers main et écris cette ligne, seule, dans sa description :
${codeLine(code)}
Si tu ne peux pas envoyer ton travail, explique-le à la personne et arrête-toi.`;
}

/** Opens Claude Code in the browser, with the project and the brief already filled in. */
export function claudeLink(work: Work): string {
  const url = new URL('https://claude.ai/code');
  url.searchParams.set('repositories', work.repository);
  url.searchParams.set('prompt', brief(work));
  // Spaces as %20: "+" is not read as a space everywhere.
  return url.href.replaceAll('+', '%20');
}
