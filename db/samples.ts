// Invented projects and people, to try the site on your own computer.
import { readFile } from 'node:fs/promises';
import { newCode } from '../core/code.ts';
import type { Database } from './database.ts';

type Sample = { slug: string; name: string; purpose: string; accepted: number; active: number; tasks: [string, string][] };

const projects: Sample[] = [
  {
    slug: 'un-seul-bouton', name: 'Un seul bouton', accepted: 9, active: 2,
    purpose: "Un clavier pour les personnes paralysées qui ne peuvent appuyer que sur un bouton.",
    tasks: [
      ['Afficher les groupes de lettres', "Afficher six groupes de lettres, assez grands pour être lus de loin."],
      ['Faire défiler les groupes', "Mettre chaque groupe en surbrillance l'un après l'autre, toutes les deux secondes."],
      ['Choisir un groupe en appuyant', "Quand la personne appuie, garder le groupe en surbrillance et passer à ses lettres."],
      ['Écrire la lettre choisie', "Ajouter la lettre à la fin de la phrase, puis revenir aux groupes."],
      ['Effacer la dernière lettre', "Ajouter une case qui efface la dernière lettre écrite."],
      ['Ajouter les espaces', "Ajouter une case qui termine le mot."],
      ['Régler la vitesse', "Permettre de choisir une vitesse de défilement entre une et cinq secondes."],
      ['Se souvenir des réglages', "Garder la vitesse choisie quand on rouvre le clavier."],
      ['Garder des phrases habituelles', "Permettre d'enregistrer des phrases comme « J'ai soif » et de les retrouver en un appui."],
      ['Lire la phrase à voix haute', "Ajouter une case qui lit la phrase avec la voix de l'ordinateur."],
      ['Proposer la fin des mots', "Proposer trois mots possibles après deux lettres écrites."],
      ['Choisir la voix', "Permettre de choisir parmi les voix installées sur l'ordinateur.\n\nLa personne doit pouvoir écouter un exemple avant de choisir."],
      ['Couper la lecture', "Arrêter la lecture à voix haute en appuyant une fois."],
      ['Marcher sans internet', "Le clavier doit continuer à marcher quand la connexion est coupée."],
      ['Prévenir quelqu\'un', "Ajouter une case qui joue un son fort pour appeler une personne dans la pièce."],
      ['Augmenter le contraste', "Ajouter un affichage noir et jaune pour les personnes qui voient mal."],
    ],
  },
  {
    slug: 'courrier-clair', name: 'Courrier clair', accepted: 4, active: 1,
    purpose: "Tu prends en photo une lettre de l'administration, et il t'explique ce qu'elle veut dire.",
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
    slug: 'table-sonore', name: 'Table sonore', accepted: 2, active: 1,
    purpose: "Un jeu de société où tout est aussi annoncé à voix haute, pour jouer avec une personne aveugle.",
    tasks: [
      ['Dessiner le plateau', "Afficher un plateau rond de douze cases."],
      ['Lancer le dé', "Tirer un nombre de un à six et l'annoncer à voix haute."],
      ['Donner un son à chaque case', "Chaque case doit se reconnaître à son bruit."],
      ['Annoncer le tour de chacun', "Dire le nom de la personne qui doit jouer."],
      ['Répéter la dernière annonce', "Ajouter une touche qui répète ce qui vient d'être dit."],
      ['Décrire toute la partie', "Dire où se trouve chaque joueur quand on le demande."],
      ['Jouer au clavier seul', "Toute la partie doit pouvoir se jouer sans souris."],
    ],
  },
];

export const SAMPLE_PEOPLE = [
  { id: 1, login: 'exemple-nadia', name: 'Nadia' },
  { id: 2, login: 'exemple-karim', name: 'Karim' },
  { id: 3, login: 'exemple-tom', name: 'Tom' },
  { id: 4, login: 'exemple-sofia', name: 'Sofia' },
];

export async function addSamples(db: Database, now = new Date()): Promise<void> {
  const HOUR = 60 * 60 * 1000;
  await db.transaction(async (sql) => {
    const people: number[] = [];
    for (const p of SAMPLE_PEOPLE) {
      people.push((await sql.query<{ id: number }>(
        'insert into people (github_id, github_login, display_name) values ($1, $2, $3) returning id', [p.id, p.login, p.name])).rows[0]!.id);
    }
    let turn = 0;
    for (const [index, project] of projects.entries()) {
      const image = ['clavier', 'courrier', 'table'][index]!;
      const cover = await readFile(`${process.cwd()}/db/samples/${image}.webp`);
      const projectId = (await sql.query<{ id: number }>(
        `insert into projects (slug, name, purpose, repo_id, setup_step, state, cover)
         values ($1, $2, $3, $4, 'verified', 'open', $5) returning id`,
        [project.slug, project.name, project.purpose, index + 1, cover])).rows[0]!.id;
      for (const [i, [title, brief]] of project.tasks.entries()) {
        const taskId = (await sql.query<{ id: number }>(
          'insert into tasks (project_id, number, title, brief) values ($1, $2, $3, $4) returning id', [projectId, i + 1, title, brief])).rows[0]!.id;
        if (i >= project.accepted + project.active) continue;
        const done = i < project.accepted;
        const start = new Date(now.getTime() - (project.accepted - i) * 9 * HOUR - (done ? 5 : 0) * HOUR);
        await sql.query(
          `insert into reservations (task_id, person_id, code, status, created_at, ended_at, end_reason)
           values ($1, $2, $3, 'review', $4, $5, $6)`,
          [taskId, people[turn++ % people.length], newCode(), done ? start : now, done ? new Date(start.getTime() + 3 * HOUR) : null, done ? 'accepted' : null]);
      }
    }
  });
}
