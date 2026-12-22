import type { TaskState } from '../../db/reading.ts';

// Every sentence of the site is here, so that it can be translated.
const count = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export const t = {
  title: 'Commonyard',
  description: 'Des logiciels gratuits, faits à plusieurs. Choisis une tâche, et Claude écrit le code à ta place.',
  skip: 'Aller au contenu',
  nav: { projects: 'Projets', how: 'Comment participer', signIn: 'Se connecter' },
  footer: { source: 'Voir le code du site', licence: 'Site libre et gratuit (licence AGPL).', demo: 'Version d’essai : les projets et les personnes sont inventés.' },

  home: {
    title: ['Des logiciels gratuits,', 'faits à plusieurs'],
    lead: 'Choisis un projet et prends une petite tâche. Claude écrit le code à ta place. On vérifie que ça marche, puis on l’ajoute au projet avec ton nom.',
    choose: 'Voir les projets',
    picture: 'Dessin d’une rue. Trois immeubles sont finis, chacun par une personne différente. Un quatrième est en cours. Le dernier emplacement est vide.',
    pictureCaption: 'Par exemple, pour construire une rue en 3D, chacun fait un immeuble.',
    street: [
      { name: 'Nadia', state: 'a fait celui-ci' },
      { name: 'Karim', state: 'a fait celui-ci' },
      { name: 'Sofia', state: 'est en train de le faire' },
      { name: 'Tom', state: 'a fait celui-ci' },
      { name: 'Et toi ?', state: 'il reste une place' },
    ],
    stepsTitle: 'Comment participer',
    steps: [
      { title: 'Choisis une tâche', text: 'Par exemple, faire un immeuble. On t’explique ce qui est attendu.' },
      { title: 'Ouvre Claude et appuie sur Envoyer', text: 'Un bouton ouvre Claude avec les explications déjà écrites.' },
      { title: 'Claude fait le travail', text: 'Il écrit le code et nous l’envoie. Tu n’as rien à installer, et pas besoin de savoir coder.' },
    ],
    needs: 'Il te faut un compte GitHub (gratuit) et un abonnement Claude payant. Chaque tâche utilise un peu de cet abonnement.',
    example: { tasks: ['Immeuble n° 3', 'Immeuble n° 4', 'Immeuble n° 5'], message: 'Construis l’immeuble n° 5 de la rue…', added: 'Ajouté au projet', by: 'Fait par toi' },
    projects: 'Les projets',
    noProject: 'Il n’y a pas encore de projet.',
    checksTitle: 'Et si Claude se trompe ?',
    checksLead: 'Ça arrive. C’est pour ça qu’on vérifie son travail avant de l’ajouter.',
    checks: [
      'Des tests automatiques regardent si tout marche encore.',
      'Une personne regarde le résultat et dit oui ou non.',
      'Si c’est non, on t’explique quoi demander à Claude pour corriger.',
    ],
    done: (done: number, free: number) => `${count(done, 'tâche faite', 'tâches faites')}, ${free} à prendre`,
    legend: { done: 'faite', active: 'en cours', free: 'à prendre' },
  },

  project: {
    help: 'Voir les tâches à prendre',
    more: 'Voir le projet',
    progress: (accepted: number, total: number) => `${count(accepted, 'tâche faite', 'tâches faites')} sur ${total}`,
    note: 'C’est gratuit. Tout le monde peut voir le code et s’en servir.',
    figures: { accepted: ['tâche faite', 'tâches faites'], active: ['tâche en cours', 'tâches en cours'], free: ['tâche à prendre', 'tâches à prendre'] },
    freeTitle: 'Tâches à prendre',
    noFree: 'Tout est déjà pris. Reviens plus tard : si quelqu’un abandonne sa tâche, elle réapparaît ici.',
    activeTitle: 'En cours',
    latestTitle: 'Déjà fait',
    noLatest: 'Rien pour l’instant.',
    by: 'par',
  },

  task: {
    number: (n: number) => `Tâche ${n}`,
    states: {
      free: 'À prendre', reserved: 'Prise', checking: 'Tests en cours', correction: 'À corriger', review: 'À valider', accepted: 'Faite',
    } satisfies Record<TaskState, string>,
    todo: 'Ce qu’il faut faire',
    freeTitle: 'Personne ne l’a encore prise',
    soon: 'Bientôt, tu pourras la prendre ici. On est en train de construire cette partie du site.',
    takenTitle: 'Elle est déjà prise',
    taken: (name: string) => `C’est ${name} qui la fait.`,
    doneTitle: 'Elle est faite',
    done: (name: string) => `C’est ${name} qui l’a faite.`,
    others: 'Voir les autres tâches',
  },

  person: {
    work: (n: number) => (n === 0 ? 'N’a pas encore fait de tâche' : `A fait ${count(n, 'tâche', 'tâches')}`),
    empty: 'Quand une de ses tâches sera validée, elle apparaîtra ici.',
    you: 'Choisir une tâche',
  },

  signIn: {
    title: 'Se connecter',
    lead: 'Avec ton compte GitHub. C’est lui qui nous dit que le travail envoyé par Claude vient de toi.',
    button: 'Continuer avec GitHub',
    points: [
      'On voit seulement ton nom de compte GitHub et son numéro.',
      'Sur le site, tu choisis le nom que les autres voient.',
      'On ne te demandera jamais ton mot de passe Claude.',
    ],
    demo: 'Version d’essai : entre avec une personne inventée.',
    enterAs: (name: string) => `Entrer comme ${name}`,
    closed: 'Sur cette version d’essai, tu peux tout regarder, mais pas te connecter.',
    missing: 'La connexion n’est pas encore configurée sur ce site.',
    failed: 'La connexion n’a pas marché. Tu peux réessayer.',
  },

  account: {
    title: 'Ton compte',
    welcome: 'Bienvenue',
    welcomeLead: 'Quel nom veux-tu montrer aux autres ?',
    name: 'Ton nom sur le site',
    nameHelp: 'Un prénom ou un pseudo suffit. 40 caractères au plus.',
    save: 'Enregistrer',
    saved: 'C’est enregistré.',
    badName: 'Écris un nom de 1 à 40 caractères.',
    github: (login: string) => `Ton compte GitHub est ${login}. Sur GitHub, les gens verront ce nom à côté du code que tu envoies.`,
    page: 'Voir ma page',
    signOut: 'Se déconnecter',
    blocked: 'Ton compte est bloqué. Tu ne peux plus prendre de tâche.',
    deleteTitle: 'Supprimer mon compte',
    deleteText: 'On efface ton nom et ton compte GitHub du site. D’autres pourront prendre tes tâches en cours. Ce que tu as déjà fait reste dans les projets, sans ton nom. Sur GitHub, ton nom reste visible, et on ne peut pas l’enlever.',
    deleteBlocked: 'Comme ton compte est bloqué, on garde ton numéro de compte GitHub, sans ton nom, pour qu’il reste bloqué si tu reviens.',
    deleteConfirm: 'J’ai compris, je veux supprimer mon compte',
    deleteButton: 'Supprimer mon compte',
  },

  notFound: { title: 'Cette page n’existe pas', lead: 'L’adresse est peut-être mal écrite.', back: 'Voir les projets' },
  error: { title: 'Quelque chose n’a pas marché', lead: 'Le problème vient du site, pas de toi.', retry: 'Réessayer' },
};
