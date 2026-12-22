import type { TaskState } from '../../db/reading.ts';

// Every sentence of the site is here, so that it can be translated.
const count = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export const t = {
  title: 'Commonyard',
  description: 'Prête un peu de ton IA pour construire des logiciels gratuits et utiles, avec d’autres personnes.',
  skip: 'Aller au contenu',
  nav: { projects: 'Projets', how: 'Comment ça marche', signIn: 'Se connecter' },
  footer: { source: 'Code source', licence: 'Logiciel libre, sous licence AGPL.', demo: 'Version d’essai : les projets et les personnes sont inventés.' },

  home: {
    title: ['Ton IA peut aider', 'à créer un logiciel utile'],
    lead: 'Fais écrire un peu de code à ton Claude, pour des projets gratuits qui rendent service à des gens.',
    choose: 'Choisir un projet',
    stage: 'Un clavier en construction. Les IA de trois personnes y travaillent en même temps.',
    stageCaption: 'Un même logiciel, construit par les IA de plusieurs personnes.',
    stageApp: { text: 'J’ai soif', suggest: 'Proposer un mot', speak: 'Lire à voix haute' },
    helpers: [
      { who: 'L’IA de Karim', does: 'écrit les suggestions' },
      { who: 'L’IA de Nadia', does: 'ajoute la voix' },
      { who: 'L’IA de Tom', does: 'vérifie les lettres' },
    ],
    stepsTitle: 'Trois choses à faire, puis ton Claude s’en occupe',
    steps: [
      { title: 'Tu choisis une tâche', text: 'Un petit morceau d’un projet qui te plaît.' },
      { title: 'Elle est réservée pour toi', text: 'Pendant 4 heures, personne d’autre ne peut la prendre.' },
      { title: 'Ton Claude écrit le code', text: 'Dans ton navigateur, avec ton abonnement. Rien à installer.' },
    ],
    reserved: { task: 'Lire la phrase à voix haute', left: 'Encore 3 h 42' },
    projects: 'Les projets en cours',
    noProject: 'Aucun projet n’est ouvert pour l’instant.',
    checksTitle: 'Aucun code n’est ajouté sans être vérifié',
    checksLead: 'Une IA peut se tromper, ou être utilisée pour de mauvaises raisons. Voici ce qui se passe avant d’ajouter un morceau de code.',
    checks: [
      'On teste que le logiciel marche toujours',
      'On refuse le code qui touche à ces tests',
      'Une personne relit le résultat',
      'Si le code change ensuite, on recommence',
    ],
    done: (n: number) => (n === 0 ? 'Tout reste à construire' : n === 1 ? '1 tâche est déjà terminée' : `${n} tâches sont déjà terminées`),
    left: (free: number) => (free === 0 ? 'Il n’en reste aucune à prendre pour l’instant.' : `En bleu, celles en cours. Il en reste ${free} à prendre.`),
  },

  project: {
    help: 'Aider ce projet',
    more: 'En savoir plus',
    progress: (accepted: number, total: number) => `${accepted} sur ${count(total, 'tâche terminée', 'tâches terminées')}`,
    free: (n: number) => (n === 0 ? 'Aucune tâche libre en ce moment' : count(n, 'tâche libre', 'tâches libres')),
    note: 'Gratuit, et tout le monde peut voir son code.',
    figures: { accepted: ['tâche terminée', 'tâches terminées'], active: ['tâche en cours', 'tâches en cours'], free: ['tâche à prendre', 'tâches à prendre'] },
    freeTitle: 'À prendre maintenant',
    noFree: 'Toutes les tâches sont prises. Reviens plus tard : une tâche non terminée redevient libre.',
    activeTitle: 'En cours',
    latestTitle: 'Les derniers ajouts',
    noLatest: 'Rien n’a encore été ajouté. Tu peux être la première personne.',
    by: 'par',
  },

  task: {
    number: (n: number) => `Tâche ${n}`,
    states: {
      free: 'Libre', reserved: 'Réservée', checking: 'En contrôle', correction: 'À corriger', review: 'En relecture', accepted: 'Terminée',
    } satisfies Record<TaskState, string>,
    todo: 'Ce qu’il faut faire',
    freeTitle: 'Cette tâche est libre',
    soon: 'On ne peut pas encore réserver une tâche. C’est la prochaine partie du site qu’on construit.',
    takenTitle: 'Quelqu’un s’en occupe',
    taken: (name: string) => `${name} travaille sur cette tâche.`,
    doneTitle: 'C’est fait',
    done: (name: string) => `Construit par ${name}.`,
    others: 'Voir les tâches libres',
  },

  person: {
    work: (n: number) => (n === 0 ? 'N’a encore rien ajouté' : `A construit ${count(n, 'morceau', 'morceaux')} de logiciel`),
    empty: 'Ses contributions apparaîtront ici une fois acceptées.',
    you: 'Choisir une tâche',
  },

  signIn: {
    title: 'Se connecter',
    lead: 'On utilise ton compte GitHub pour reconnaître ton travail quand ton Claude l’envoie.',
    button: 'Continuer avec GitHub',
    points: [
      'On lit seulement ton identifiant et ton nom de compte.',
      'Tu choisis ensuite le nom affiché sur le site.',
      'On ne te demandera jamais l’accès à ton compte Claude.',
    ],
    demo: 'Version d’essai : entre avec une personne inventée.',
    enterAs: (name: string) => `Entrer comme ${name}`,
    missing: 'La connexion n’est pas encore configurée sur ce site.',
    failed: 'La connexion n’a pas marché. Réessaie, ça vient peut-être de GitHub.',
  },

  account: {
    title: 'Ton compte',
    welcome: 'Bienvenue',
    welcomeLead: 'Choisis le nom qui apparaîtra sur ce que tu construis.',
    name: 'Nom affiché sur le site',
    nameHelp: 'Un prénom ou un pseudo suffit. 40 caractères au plus.',
    save: 'Enregistrer',
    saved: 'C’est enregistré.',
    badName: 'Écris un nom de 1 à 40 caractères.',
    github: (login: string) => `Connecté avec le compte GitHub ${login}. Ce nom reste visible sur GitHub, sur le code que tu envoies.`,
    page: 'Voir ma page',
    signOut: 'Se déconnecter',
    blocked: 'Ton compte est bloqué. Tu ne peux plus prendre de tâche.',
    deleteTitle: 'Supprimer mon compte',
    deleteText: 'Ton nom et ton compte GitHub sont retirés du site, et tes tâches en cours redeviennent libres. Ce que tu as construit reste dans les projets, sans ton nom. L’historique sur GitHub reste public : on ne peut pas l’effacer.',
    deleteBlocked: 'Comme ton compte est bloqué, on garde ton numéro de compte GitHub, sans ton nom, pour qu’il reste bloqué si tu reviens.',
    deleteConfirm: 'Je comprends et je veux supprimer mon compte',
    deleteButton: 'Supprimer mon compte',
  },

  notFound: { title: 'Cette page n’existe pas', lead: 'L’adresse est fausse, ou la page a été retirée.', back: 'Voir les projets' },
  error: { title: 'Quelque chose n’a pas marché', lead: 'Le problème vient du site, pas de toi.', retry: 'Réessayer' },
};
