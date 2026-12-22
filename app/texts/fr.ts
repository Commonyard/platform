import type { EndReason } from '../../core/reservation.ts';
import type { TaskState } from '../../db/reading.ts';
import type { Problem, Refusal } from '../../db/reservations.ts';

// Every sentence of the site is here, so that it can be translated.
const count = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export const t = {
  title: 'Commonyard',
  description: 'Des logiciels gratuits, faits à plusieurs. Choisis une tâche, et Claude écrit le code à ta place.',
  skip: 'Aller au contenu',
  nav: { projects: 'Projets', how: 'Comment participer', mine: 'Mes tâches', signIn: 'Se connecter' },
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
    freeText: 'Si tu la prends, elle est à toi pendant 4 heures. Tu peux la rendre quand tu veux.',
    take: 'Prendre cette tâche',
    closed: 'Sur cette version d’essai, tu peux tout regarder, mais pas prendre de tâche.',
    mineTitle: 'C’est toi qui la fais',
    mineLink: 'Continuer',
    refused: {
      taken: 'Quelqu’un vient de la prendre. Choisis-en une autre.',
      unfinished: 'Tu as déjà une tâche en cours. Finis-la ou rends-la, puis reviens.',
      too_many: 'Tu as déjà trois tâches en cours. Attends qu’une d’elles soit finie.',
      project_closed: 'Ce projet est en pause. On ne peut pas prendre de tâche pour l’instant.',
      not_allowed: 'Tu ne peux pas prendre de tâche avec ce compte.',
      unknown_task: 'Cette tâche n’existe plus.',
    } satisfies Record<Refusal, string>,
    takenTitle: 'Elle est déjà prise',
    taken: (name: string) => `C’est ${name} qui la fait.`,
    doneTitle: 'Elle est faite',
    done: (name: string) => `C’est ${name} qui l’a faite.`,
    others: 'Voir les autres tâches',
  },

  mine: {
    title: 'Mes tâches',
    none: 'Tu n’as pas de tâche en ce moment.',
    choose: 'Choisir une tâche',
    left: 'Il te reste',
    over: 'Le temps est écoulé',
    duration: (minutes: number) => {
      const [days, hours, rest] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60];
      if (days) return `${count(days, 'jour', 'jours')}${hours ? ` et ${hours} h` : ''}`;
      return hours ? `${hours} h ${String(rest).padStart(2, '0')}` : `${Math.max(1, rest)} min`;
    },
    read: { title: 'Lis ce que Claude va recevoir', text: 'C’est ce texte, et rien d’autre, qui sera envoyé à Claude.' },
    open: {
      title: 'Ouvre Claude et appuie sur Envoyer',
      button: 'Ouvrir Claude',
      text: 'Claude affichera un message qui demande d’être prudent. C’est normal : il le fait dès qu’un texte vient d’un autre site. La tâche utilisera un peu de ton abonnement.',
    },
    wait: { title: 'Laisse-le travailler', text: 'Quand il a fini, il nous envoie son travail. Cette page se met à jour toute seule.' },
    demo: 'Version d’essai : ce projet est inventé, donc Claude ne trouvera pas son code.',
    giveBack: 'Rendre la tâche',
    pull: (n: number) => `Voir le travail envoyé (pull request n° ${n})`,
    checking: { title: 'Ton travail est arrivé', text: 'On lance les tests. Ça prend quelques minutes.' },
    review: { title: 'Les tests marchent', text: 'Une personne va regarder le résultat. Tu n’as rien à faire, et tu peux prendre une autre tâche.' },
    correction: { title: 'Il y a quelque chose à corriger', copy: 'Copie ce message et envoie-le à Claude, dans la même conversation :' },
    problem: (p: Problem) => p.kind === 'check' ? `Le test « ${p.name} » ne passe pas.`
      : p.kind === 'protected' ? `Le fichier « ${p.name} » ne doit pas être modifié : il sert à vérifier le travail.`
      : 'Il y a trop de fichiers modifiés pour une seule tâche.',
    /** Sent to Claude by the person. */
    fix: (pull: number, problems: Problem[], message: string | null) => [
      `Il faut corriger la pull request n° ${pull} :`,
      ...problems.map((p) => p.kind === 'check' ? `- le test « ${p.name} » échoue. Regarde pourquoi et corrige ton code, sans toucher au test ;`
        : p.kind === 'protected' ? `- remets le fichier « ${p.name} » exactement comme avant ;`
        : '- elle modifie trop de fichiers. Garde seulement ce qui est utile à la tâche ;'),
      ...(message ? [`- la personne qui a relu demande : ${message}`] : []),
      'Envoie la correction dans la même pull request.',
    ].join('\n'),
    copy: 'Copier',
    copied: 'Copié',
    pastTitle: 'Avant',
    past: {
      accepted: 'Validée et ajoutée au projet',
      refused: 'Pas gardée',
      expired: 'Temps écoulé',
      cancelled: 'Rendue',
      stopped: 'Arrêtée avec le projet',
    } satisfies Record<EndReason, string>,
    pretend: {
      title: 'Pour essayer sans Claude',
      text: 'Ces boutons n’existent que sur cet ordinateur. Ils font comme si Claude ou les tests avaient répondu.',
      send: 'Claude envoie son travail',
      pass: 'Les tests réussissent',
      fail: 'Les tests échouent',
      touch: 'Claude modifie un fichier interdit',
      fix: 'Claude envoie une correction',
    },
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
