// Invented projects and people, to try the site on your own computer.
import { readFile } from 'node:fs/promises';
import { newCode } from '../core/code.ts';
import type { Database } from './database.ts';

type Sample = { slug: string; name: string; purpose: string; accepted: number; active: number; tasks: [string, string][] };

const projects: Sample[] = [
  {
    slug: 'paris-en-3d', name: 'Paris en 3D', accepted: 9, active: 2,
    purpose: "Une maquette de Paris à visiter dans son navigateur. Chacun construit une rue.",
    tasks: ([
      "Rue de Rivoli", "Rue Mouffetard", "Rue des Abbesses", "Place des Vosges", "Rue Montorgueil", "Rue Cler", "Rue de Lappe",
      "Rue Daguerre", "Quai de Valmy", "Rue Oberkampf", "Rue des Martyrs", "Rue de Belleville", "Rue Crémieux", "Rue Lepic",
      "Rue de la Roquette", "Boulevard Saint-Michel",
    ].map((street) => [street,
      `Construire « ${street} » en 3D : les immeubles, les trottoirs et les arbres.\n\nLa forme et la hauteur des immeubles sont déjà dans le dossier « donnees ». Il faut leur ajouter des fenêtres, des portes et des toits.\n\nOn doit pouvoir s'y promener sans traverser les murs.`]) as [string, string][]),
  },
  {
    slug: 'courrier-clair', name: 'Courrier clair', accepted: 4, active: 1,
    purpose: "Tu prends en photo une lettre compliquée, et le logiciel t'explique ce qu'elle veut dire.",
    tasks: [
      ['Choisir une photo', "Permettre de choisir une photo ou d'en prendre une avec le téléphone."],
      ['Redresser la photo', "Remettre droite une lettre photographiée de travers."],
      ['Lire le texte', "Reconnaître le texte de la lettre, sans l'envoyer sur internet."],
      ['Montrer la lettre et son texte', "Afficher la photo et le texte reconnu l'un à côté de l'autre."],
      ['Trouver les dates limites', "Repérer les dates avant lesquelles il faut agir et les afficher en premier."],
      ['Trouver les montants', "Repérer les sommes à payer et dire à qui."],
      ['Signaler un passage mal lu', "Souligner les mots dont on n'est pas sûr, pour que la personne vérifie."],
      ['Expliquer les mots difficiles', "Donner une définition simple quand on appuie sur un mot de l'administration."],
      ['Effacer la lettre', "Ajouter un bouton qui supprime la photo et le texte de l'appareil."],
      ['Imprimer le résumé', "Préparer une page simple à imprimer, en gros caractères."],
    ],
  },
  {
    slug: 'planning-des-benevoles', name: 'Planning des bénévoles', accepted: 2, active: 1,
    purpose: "Pour les associations : voir qui vient, quel jour et à quelle heure.",
    tasks: [
      ['Afficher la semaine', "Afficher les sept jours de la semaine, avec le nom des personnes présentes."],
      ['Ajouter une personne', "Permettre d'ajouter un bénévole avec son prénom et son téléphone."],
      ['Dire quand on est là', "Chaque bénévole choisit les jours et les heures où il peut venir."],
      ['Prévenir quand il manque du monde', "Afficher en rouge les moments où il y a moins de deux personnes."],
      ['Se faire remplacer', "Un bénévole qui ne peut plus venir peut demander à un autre de prendre sa place."],
      ['Imprimer le planning', "Préparer une page à imprimer et à accrocher au mur."],
      ['Marcher sur téléphone', "Le planning doit être facile à lire sur un petit écran."],
    ],
  },
];

export const SAMPLE_PEOPLE = [
  { id: 1, login: 'exemple-nadia', name: 'Nadia' },
  { id: 2, login: 'exemple-karim', name: 'Karim' },
  { id: 3, login: 'exemple-tom', name: 'Tom' },
  { id: 4, login: 'exemple-sofia', name: 'Sofia' },
  { id: 5, login: 'exemple-alex', name: 'Alex' },
];
export const SAMPLE_OWNER = 5;

const PROPOSAL = {
  slug: 'mon-quartier-accessible', name: 'Mon quartier accessible',
  purpose: 'Une carte qui dit si on peut entrer dans un lieu en fauteuil roulant ou avec une poussette.',
  doc: `## Ce qu'on pourra faire

Avant de sortir, on cherche un café, une pharmacie ou une mairie. La carte dit s'il y a une marche à l'entrée, une rampe ou une porte trop étroite.

## La première version

- Chercher un lieu dans une ville.
- Voir s'il est accessible, avec une couleur et une phrase.
- Ajouter ce qu'on sait sur un lieu, sans créer de compte.

## Ce qu'on ne fait pas

Pas d'itinéraire et pas de notes sur la qualité des lieux. D'autres le font déjà.

## Comment on se partage le travail

Une tâche, c'est une sorte de lieu : les cafés, les pharmacies, les gares. Chacune a sa fiche, ses questions et ses icônes.

## Les choix techniques

Les lieux viennent d'**OpenStreetMap**. Le site marche dans le navigateur, sur téléphone d'abord.`,
};

export async function addSamples(db: Database, now = new Date()): Promise<void> {
  const HOUR = 60 * 60 * 1000;
  await db.transaction(async (sql) => {
    const people: number[] = [];
    for (const p of SAMPLE_PEOPLE) {
      people.push((await sql.query<{ id: number }>(
        'insert into people (github_id, github_login, display_name, role, invited_at) values ($1, $2, $3, $4, now()) returning id',
        [p.id, p.login, p.name, p.id === SAMPLE_OWNER ? 'owner' : 'contributor'])).rows[0]!.id);
    }
    await sql.query(`insert into projects (slug, name, purpose, doc, state, proposed_by) values ($1, $2, $3, $4, 'proposed', $5)`,
      [PROPOSAL.slug, PROPOSAL.name, PROPOSAL.purpose, PROPOSAL.doc, people[3]]);
    let turn = 0;
    for (const [index, project] of projects.entries()) {
      const image = ['paris', 'courrier', 'planning'][index]!;
      const cover = await readFile(`${process.cwd()}/db/samples/${image}.webp`);
      const projectId = (await sql.query<{ id: number }>(
        `insert into projects (slug, name, purpose, repo_id, repo_name, setup_step, state, cover)
         values ($1, $2, $3, $4, $6, 'verified', 'open', $5) returning id`,
        [project.slug, project.name, project.purpose, index + 1, cover, `exemple/${project.slug}`])).rows[0]!.id;
      for (const [i, [title, brief]] of project.tasks.entries()) {
        const taskId = (await sql.query<{ id: number }>(
          'insert into tasks (project_id, number, title, brief) values ($1, $2, $3, $4) returning id', [projectId, i + 1, title, brief])).rows[0]!.id;
        if (i >= project.accepted + project.active) continue;
        const done = i < project.accepted;
        const start = new Date(now.getTime() - (project.accepted - i) * 9 * HOUR - (done ? 5 : 0) * HOUR);
        const { id } = (await sql.query<{ id: number }>(
          `insert into reservations (task_id, person_id, code, status, created_at, ended_at, end_reason)
           values ($1, $2, $3, 'review', $4, $5, $6) returning id`,
          [taskId, people[turn++ % (people.length - 1)], newCode(), done ? start : now, done ? new Date(start.getTime() + 3 * HOUR) : null, done ? 'accepted' : null])).rows[0]!;
        if (!done) {
          await sql.query(
            `insert into contributions (reservation_id, pull_id, pull_number, head_sha, preview, preview_sha, updated_at) values ($1::bigint, $1::bigint, $1::bigint, $2, $3, $2, $4)`,
            [id, `exemple-${id}-1`, cover, now]);
        }
      }
    }
  });
}
