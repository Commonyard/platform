import type { FormProblem } from '../proposer/actions.ts';
import type { EndReason } from '../../core/reservation.ts';
import type { TaskState } from '../../db/reading.ts';
import type { Managed, SetupStep } from '../../db/manage.ts';
import type { Problem, Refusal } from '../../db/reservations.ts';
import type { Accepted } from '../../worker/accept.ts';
import type { Creation } from '../../worker/create.ts';

// Every sentence of the site is here, so that it can be translated.
const count = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export const t = {
  title: 'Commonyard',
  description: 'Des logiciels open source créés à plusieurs. Choisis un projet, prends une tâche et fais-la avec Claude.',
  skip: 'Aller au contenu',
  nav: { projects: 'Projets', how: 'Comment participer', mine: 'Mes tâches', manage: 'Gestion', signIn: 'Se connecter' },
  footer: { source: 'Voir le code du site', licence: 'Site libre et gratuit (licence AGPL).', demo: 'Version d’essai : les projets et les personnes sont inventés.' },

  home: {
    title: 'Des logiciels open source créés à plusieurs',
    lead: 'Choisis un projet, prends une tâche et fais-la avec Claude.',
    choose: 'Voir les projets',
    projects: 'Les projets',
    noProject: 'Il n’y a pas encore de projet.',
  },

  how: {
    title: 'Comment participer',
    steps: [
      ['Prends une tâche', 'Elle est à toi pendant 4 heures. Personne d’autre ne peut la prendre.'],
      ['Ouvre Claude et appuie sur Envoyer', 'Les explications sont déjà écrites. Tu n’as rien à installer.'],
      ['On vérifie', 'Des tests automatiques regardent si tout marche, puis une personne regarde le résultat.'],
      ['Ton travail rejoint le projet', 'Avec ton nom dessus.'],
    ] as [string, string][],
    choose: 'Voir les projets',
    questionsTitle: 'Questions',
    questions: [
      ['Il faut savoir coder ?', 'Non. Claude écrit le code. Toi, tu choisis la tâche, tu ouvres Claude et tu appuies sur Envoyer.'],
      ['Ça coûte combien ?', 'Participer est gratuit, mais il te faut un abonnement Claude payant. Chaque tâche utilise un peu de cet abonnement. Il te faut aussi un compte GitHub, qui est gratuit.'],
      ['Et si Claude se trompe ?', 'Ça arrive. Des tests automatiques regardent si tout marche encore, puis une personne regarde le résultat. S’il y a un problème, on t’explique quoi demander à Claude pour corriger.'],
      ['Mon ordinateur risque quelque chose ?', 'Non. Claude travaille dans ton navigateur, sur les serveurs d’Anthropic. Tu n’installes rien, et le code du projet ne passe pas par ton ordinateur.'],
      ['Vous avez accès à mon compte Claude ?', 'Non. Tu ouvres toi-même Claude dans ton navigateur. On ne voit ni ton mot de passe, ni tes conversations.'],
      ['À qui sont les logiciels ?', 'À tout le monde. Chacun peut les utiliser, les modifier et les partager gratuitement.'],
    ] as [string, string][],
  },

  project: {
    progress: (accepted: number, total: number) => `${count(accepted, 'tâche faite', 'tâches faites')} sur ${total}`,
    free: (n: number) => (n === 0 ? 'Rien à prendre pour l’instant' : count(n, 'tâche à prendre', 'tâches à prendre')),
    help: 'Prendre une tâche',
    all: 'Les tâches',
    filters: { free: 'À prendre', active: 'En cours', accepted: 'Faites' },
    search: 'Chercher une tâche',
    nothing: 'Aucune tâche ne correspond.',
    noFree: 'Tout est déjà pris. Reviens plus tard : si quelqu’un abandonne sa tâche, elle réapparaît ici.',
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
      not_invited: 'Pour l’instant, on participe sur invitation. Le responsable voit que tu t’es inscrit et peut t’inviter.',
      not_allowed: 'Tu ne peux pas prendre de tâche avec ce compte.',
      unknown_task: 'Cette tâche n’existe plus.',
    } satisfies Record<Refusal, string>,
    takenTitle: 'Elle est déjà prise',
    taken: (name: string) => `C’est ${name} qui la fait.`,
    doneTitle: 'Elle est faite',
    done: (name: string) => `C’est ${name} qui l’a faite.`,
    picture: (title: string) => `Image du résultat : ${title}`,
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
    access: {
      title: 'Accepte l’invitation de GitHub',
      text: 'GitHub t’a envoyé une invitation. Sans elle, Claude ne pourra pas nous envoyer son travail. C’est à faire une seule fois par projet.',
      button: 'Voir l’invitation',
      soon: 'On prépare ton accès au projet sur GitHub. Ça prend moins d’une minute.',
    },
    demo: 'Version d’essai : ce projet est inventé, donc Claude ne trouvera pas son code.',
    giveBack: 'Rendre la tâche',
    pull: (n: number) => `Voir le travail envoyé (pull request n° ${n})`,
    checking: { title: 'Ton travail est arrivé', text: 'On lance les tests. Ça prend quelques minutes.' },
    review: { title: 'Les tests marchent', text: 'Une personne va regarder le résultat. Tu n’as rien à faire, et tu peux prendre une autre tâche.' },
    correction: { title: 'Il y a quelque chose à corriger', copy: 'Copie ce message et envoie-le à Claude, dans la même conversation :' },
    problem: (p: Problem) => p.kind === 'check' ? `Le test « ${p.name} » ne passe pas.`
      : p.kind === 'protected' ? `Le fichier « ${p.name} » ne doit pas être modifié : il sert à vérifier le travail.`
      : 'Il y a trop de fichiers modifiés pour une seule tâche.',
    /** Sent to Claude by the person. */
    fix: (pull: number, problems: Problem[], message: string | null) => [
      `Il faut corriger la pull request n° ${pull} :`,
      ...problems.map((p) => p.kind === 'check' ? `- le test « ${p.name} » échoue. Regarde pourquoi et corrige ton code, sans toucher au test ;`
        : p.kind === 'protected' ? `- remets le fichier « ${p.name} » exactement comme avant ;`
        : '- elle modifie trop de fichiers. Garde seulement ce qui est utile à la tâche ;'),
      ...(message ? [`- la personne qui a relu demande : ${message}`] : []),
      'Envoie la correction dans la même pull request.',
    ].join('\n'),
    copy: 'Copier',
    copied: 'Copié',
    path: ['Prise', 'Tests', 'Relecture', 'Ajoutée'],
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

  propose: {
    title: 'Proposer un projet',
    lead: 'Commence par un nom et une phrase. Ensuite, tu le cadres avec ton Claude.',
    mine: 'Tes propositions',
    form: {
      name: 'Nom', nameHelp: 'Exemple : Paris en 3D',
      purpose: 'À quoi il sert', purposeHelp: 'Une ou deux phrases simples. Exemple : « Une maquette de Paris à visiter dans son navigateur. »',
      cover: 'Image (facultatif)', coverHelp: 'PNG, JPEG ou WebP. Sans image, on dessine un motif.',
      next: 'Continuer',
    },
    problem: {
      name: 'Donne un nom de 1 à 80 caractères, avec des lettres ou des chiffres.',
      taken: 'Un projet a déjà ce nom.',
      purpose: 'Explique à quoi il sert, en 300 caractères au plus.',
      cover: 'Cette image ne peut pas être utilisée. Essaie un autre fichier.',
      not_invited: 'Pour l’instant, on participe sur invitation. Le responsable voit que tu t’es inscrit et peut t’inviter.',
      too_many: 'Tu as déjà cinq propositions. Supprimes-en une avant d’en ajouter.',
    } satisfies Record<FormProblem, string>,
    steps: {
      frame: { title: 'Cadre-le avec Claude', text: 'Claude te pose des questions pour préciser l’idée, puis il écrit la présentation. La conversation s’ouvre dans un nouvel onglet. Appuie sur Envoyer pour commencer.' },
      paste: { title: 'Colle la présentation ici', text: 'Quand elle te plaît, copie le bloc que Claude a écrit. Tu peux revenir la changer.' },
      show: { title: 'Montre-la aux autres', text: 'Tout le monde pourra la lire. Le responsable décide ensuite de lancer le projet.', notYet: 'Il faut d’abord enregistrer une présentation.' },
    },
    frame: 'Cadrer avec Claude',
    doc: 'Présentation', save: 'Enregistrer', saved: 'C’est enregistré.',
    badDoc: 'Il faut une présentation de 12 000 caractères au plus, et une phrase de 300 caractères au plus.',
    show: 'Publier la proposition', see: 'Voir la proposition', hide: 'Retirer la proposition',
    delete: 'Supprimer le brouillon', deleteText: 'La présentation sera perdue.',
    by: (name: string) => `Proposé par ${name}`,
    list: 'Projets proposés',
    listText: 'Ils n’ont pas encore commencé.',
    edit: 'Modifier',
    launch: 'Lancer le projet',
    launchText: 'On crée le dépôt GitHub et on y met cette présentation. Lis-la en entier : tous les Claude du projet la liront aussi.',
    changed: 'La présentation a changé depuis que tu l’as ouverte. Relis-la avant de lancer le projet.',
    readDoc: 'Lire la présentation du projet',
  },

  manage: {
    title: 'Gestion',
    tabs: { review: 'À relire', projects: 'Projets', people: 'Personnes' },
    none: 'Rien à relire pour l’instant.',
    from: (name: string) => `Fait par ${name}`,
    noPicture: 'Pas d’image pour ce travail',
    asked: 'Ce qui était demandé',
    seeCode: 'Voir le code sur GitHub',
    askClaude: 'Demander son avis à Claude',
    checksOk: 'Les tests marchent, et les fichiers qui servent à vérifier n’ont pas été touchés.',
    rulesChange: 'Les tests marchent. Ce travail change les règles du projet, donc la façon de faire et de vérifier toutes les prochaines tâches :',
    accept: 'Accepter',
    acceptText: 'Ce travail sera ajouté au projet tout de suite.',
    accepting: 'On est en train de l’ajouter au projet.',
    messageTitle: 'Ou répondre',
    message: 'Ton message',
    messageHelp: 'La personne le verra et pourra le donner à Claude. Exemple : « Il manque les arbres sur le trottoir de droite. »',
    ask: 'Demander une correction',
    refuse: 'Refuser le travail',
    needMessage: 'Écris d’abord un message, pour expliquer ta décision.',
    outcome: {
      done: 'C’est fait.',
      changed: 'Le code a changé depuis que tu l’as regardé. On relance les tests, puis tu pourras le relire.',
      not_ready: 'Un test ne passe plus. Le travail n’a pas été ajouté.',
      conflict: 'Ce travail ne s’assemble plus avec le projet, qui a changé entre-temps. Demande une correction, par exemple : « Mets ton travail à jour avec la dernière version de main. »',
      gone: 'Ce travail n’attend plus de relecture.',
      failed: 'GitHub ne répond pas. Réessaie dans un moment : rien n’est perdu.',
    } satisfies Record<Accepted | 'failed', string>,

    noProject: 'Aucun projet pour l’instant.',
    projectStates: { draft: 'Brouillon', proposed: 'Proposé', creating: 'Pas terminé', open: 'Ouvert', paused: 'Arrêté', archived: 'Archivé' } satisfies Record<Managed['state'] | 'draft', string>,
    steps: [
      ['saved', 'Le projet est lancé'], ['repo', 'Le dépôt GitHub est créé'], ['files', 'Les fichiers de départ sont en place'],
      ['protected', 'Le projet est protégé'], ['verified', 'La protection est vérifiée'],
    ] as [SetupStep, string][],
    continue: 'Continuer la création',
    creation: {
      taken: 'Un dépôt GitHub porte déjà ce nom, et il ne vient pas de ce projet. On n’y a pas touché.',
      unprotected: 'La protection du projet n’est pas complète. Continue pour la remettre.',
      failed: 'GitHub n’a pas répondu comme prévu. Ce qui est fait est gardé : tu peux continuer.',
    } satisfies Record<(Creation & { ok: false })['why'], string>,
    noGithub: 'GitHub n’est pas configuré sur ce site. On ne peut pas lancer de projet.',
    seePage: 'Voir la page publique',
    seeRepo: 'Voir le dépôt',
    stop: 'Arrêter le projet', stopText: 'Il disparaît du site, et les tâches en cours sont rendues.',
    start: 'Rouvrir le projet',
    addTasks: 'Ajouter des tâches',
    split: 'Trouver des tâches avec Claude',
    tasksHelp: 'Une liste au format JSON. Si une ligne est fausse, rien n’est ajouté.',
    firstTask: JSON.stringify([{
      number: 1,
      title: 'Préparer le projet',
      brief: `Des dizaines de personnes vont construire ce projet sans se parler, chacune avec son Claude. Pose les bases qui feront tenir leurs morceaux ensemble.

La présentation du projet est dans PROJECT.md. Pars d'elle, et demande à la personne ce qui n'est pas clair.

À la fin, il y a :
- un socle simple, rangé pour que deux tâches ne changent presque jamais le même fichier ;
- deux vrais morceaux faits jusqu'au bout, qui servent d'exemple ;
- checks/project.mjs, qui refuse ce qu'une machine peut repérer et, si le résultat se voit, en produit une image ;
- PROJECT.md, qui garde la présentation et explique en une page comment c'est rangé, comment le lancer et à quoi ressemble un bon morceau.

Tu peux changer CLAUDE.md, PROJECT.md, .claude/ et checks/.`,
    }], null, 2),
    firstHelp: 'Commence par cette tâche, déjà écrite. Ajoute-la, puis prends-la toi-même : ton Claude posera les bases du projet avec toi. Les autres tâches viendront après.',
    tasksExample: '[\n  { "number": 1, "title": "Rue de Rivoli", "brief": "Construire la rue en 3D : immeubles, trottoirs et arbres." }\n]',
    tasksAdded: (n: number) => (n > 1 ? `${n} tâches ajoutées.` : '1 tâche ajoutée.'),
    numberUsed: 'Un de ces numéros est déjà utilisé dans le projet. Rien n’a été ajouté.',
    taskCount: (accepted: number, total: number) => `${total === 0 ? 'Aucune tâche' : `${accepted} sur ${count(total, 'tâche faite', 'tâches faites')}`}`,

    invite: 'Inviter', invited: 'Peut participer', waiting: 'Attend une invitation', owner: 'Responsable', blocked: 'Compte bloqué',
    block: 'Bloquer', unblock: 'Débloquer',
    peopleHelp: 'Seules les personnes invitées peuvent prendre une tâche. Bloquer quelqu’un arrête ses tâches et lui retire l’accès aux projets.',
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
    enterAs: (name: string, isOwner: boolean) => `Entrer comme ${name}${isOwner ? ' (responsable)' : ''}`,
    closed: 'Sur cette version d’essai, tu peux tout regarder, mais pas te connecter.',
    missing: 'La connexion n’est pas encore configurée sur ce site.',
    failed: 'La connexion n’a pas marché. Tu peux réessayer.',
  },

  account: {
    title: 'Ton compte',
    welcome: 'Bienvenue',
    welcomeLead: 'Quel nom veux-tu montrer aux autres ?',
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
