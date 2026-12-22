# 3. Conception détaillée de la première version

La base de données est décrite dans [`db/migrations/`](../db/migrations/). Ce document explique le reste.

## Les écrans

| Adresse | Qui | Contenu |
| --- | --- | --- |
| `/` | Tous | Ce qu'est Commonyard, en deux phrases. Les projets. Rien d'autre. |
| `/comment-participer` | Tous | Les quatre étapes, puis les questions. |
| `/proposer` | Personne invitée | Un nom, une phrase, une image. Et ses propositions. |
| `/projets/:projet/cadrer` | Auteur, responsable | Ouvrir Claude pour cadrer, coller la présentation, la publier. |
| `/projets/:projet`, proposé | Tous | La présentation. Le responsable y lance le projet. |
| `/projets/:projet` | Tous | Le but, l'avancement, et la liste des tâches avec un filtre et une recherche. |
| `/projets/:projet/taches/:numero` | Tous | La consigne, l'état, et le bouton « Réserver ». |
| `/mes-taches` | Contributeur | Ses tâches en cours : temps restant, consigne complète, bouton pour ouvrir Claude, résultat des contrôles. |
| `/personnes/:numero` | Tous | Le nom choisi et ce que la personne a construit. |
| `/compte` | Contributeur | Changer de nom, supprimer son compte. |
| `/gestion` | Responsable | Contributions à relire, projets, personnes. |
| `/gestion/projets/:projet` | Responsable | La création étape par étape, puis les tâches. |
| `/gestion/contributions/:id` | Responsable | Image, consigne, lien vers le code, et les trois décisions. |
| `/gestion/personnes` | Responsable | Inviter, bloquer, débloquer. |

Le site commence en français. Tous les textes sont rangés dans `app/texts/`, pour pouvoir le traduire.

Sans base de données configurée, sur l'ordinateur d'un développeur, le site s'ouvre avec des projets et des personnes inventés.

### L'apparence

Le site est sobre : du texte noir sur fond blanc, et un seul bleu pour ce qu'on peut faire. Les images des projets apportent la couleur. Une page répond à une seule question : si une information n'aide pas à y répondre, elle va ailleurs.

Le site suit le mode clair ou sombre de l'appareil.

## La vie d'une réservation

| Quand | Ce qui se passe | Nouvel état | Temps restant |
| --- | --- | --- | --- |
| Une personne réserve une tâche libre | Un code est créé | `reserved` | 4 heures |
| Une pull request valable arrive | Elle est reliée à la tâche | `checking` | Arrêté |
| Un contrôle échoue | La personne voit quoi corriger | `correction` | 48 heures |
| Tous les contrôles réussissent | Elle passe chez le responsable | `review` | Arrêté |
| Le code change | On oublie la relecture et l'image | `checking` | Arrêté |
| Le responsable demande une correction | Son message est affiché | `correction` | 48 heures |
| Le responsable accepte et GitHub fusionne | Le travail apparaît sur le projet | Fin : `accepted` | |
| Le responsable refuse | La raison est affichée, la tâche redevient libre | Fin : `refused` | |
| Le temps est écoulé | La tâche redevient libre | Fin : `expired` | |
| La personne annule ou ferme sa pull request | La tâche redevient libre | Fin : `cancelled` | |
| Le projet est arrêté ou la personne bloquée | La tâche redevient libre | Fin : `stopped` | |

Tout autre passage est une erreur : il est refusé et noté dans le journal.

**Combien de tâches à la fois ?** Une seule tâche où rien n'a encore été renvoyé, et trois en tout en comptant celles qui attendent une relecture. Sinon, quelqu'un de motivé resterait bloqué tant que le responsable n'a pas relu.

## La consigne envoyée à Claude

```text
Projet : {nom du projet}
Tâche {numéro} : {titre}

{consigne écrite par le responsable}

Suis les règles du fichier CLAUDE.md. Fais seulement cette tâche.
Quand c'est terminé, ouvre une pull request vers main et écris cette ligne, seule, dans sa description :
Commonyard: CY-7K3M9QRT
Si tu ne peux pas envoyer ton travail, explique-le à la personne et arrête-toi.
```

- Une seule fonction fabrique ce texte. La page affiche son résultat et le bouton l'utilise tel quel.
- La consigne fait 2 000 caractères au plus. Les détails vont dans des fichiers du projet.
- Le bouton ouvre `https://claude.ai/code` avec `repositories` et `prompt`.

## Suivre GitHub

Rien ne tourne en permanence : un hébergement gratuit s'endort quand personne ne vient, et la base de données aussi. Deux choses réveillent le suivi.

**Un message de GitHub.** GitHub appelle l'adresse `/github` quand une pull request change ou quand des contrôles se terminent. Le site vérifie la signature et garde seulement le numéro du dépôt. Il répond tout de suite, puis va lire chez GitHub ce qui a bougé dans ce projet. Il ne croit jamais le contenu du message : un message en double, en retard ou dans le désordre ne change rien.

**Une visite.** GitHub ne renvoie pas un message perdu. Quand quelqu'un ouvre un projet, une tâche, « Mes tâches » ou la gestion, le site regarde donc aussi les projets où il y a du travail en cours, au plus une fois toutes les 5 minutes par projet. Il attend seulement 20 secondes quand une réservation est terminée, quand une personne doit accepter l'invitation de GitHub, ou quand le secret des messages n'est pas configuré, par exemple sur l'ordinateur d'un développeur.

Pour chaque pull request :

1. **Relier.** Chercher la ligne `Commonyard:`. Vérifier le code, l'auteur, le dépôt et la branche visée. Sinon, l'ignorer.
2. **Regarder les fichiers modifiés.** Le site lit lui-même la liste chez GitHub. Un changement dans `.github/`, `.claude/`, `checks/`, `CLAUDE.md` ou `PROJECT.md` met la contribution en correction, même si les contrôles sont verts.
3. **Lire les contrôles** de la dernière version du code, produits par GitHub Actions et rien d'autre.
4. **Prendre l'image**, si le projet en produit une (étape 5). Elle est décodée, réduite et réenregistrée par le site. Une image trop lourde ou illisible est ignorée. Elle s'appelle `picture.png`, dans un fichier nommé `picture` déposé par les contrôles. Seul le responsable la voit avant d'accepter ; ensuite, elle est publique.

Une pull request créée avant la fin du délai compte, même si le site la voit après, tant que personne d'autre n'a repris la tâche. Si GitHub ne répond pas pour un projet, aucune réservation de ce projet n'expire en attendant.

Une seule pull request compte par réservation : la première. La fermer rend la tâche.

## Accepter une contribution

1. Relire l'état chez GitHub : version, contrôles, fichiers.
2. Si la version n'est plus celle affichée au responsable, arrêter et lui demander de relire.
3. Enregistrer la version acceptée.
4. Demander la fusion de cette version précise.
5. Terminer la réservation.

Si le site s'arrête entre 4 et 5, le regard suivant voit que la pull request est fusionnée et termine le travail. Si GitHub refuse la fusion, la contribution revient en relecture avec l'explication.

## Proposer un projet

| État | Qui le voit | Ce qui existe |
| --- | --- | --- |
| `draft` | Son auteur et le responsable | Un nom, une phrase, peut-être une présentation |
| `proposed` | Tout le monde | La présentation complète |
| `creating` | Le responsable | Le dépôt se crée |
| `open` | Tout le monde | Le projet et ses tâches |

Le cadrage se fait dans une conversation ordinaire de Claude, chez l'auteur. Le site ouvre `https://claude.ai/new?q=` avec un court texte et l'idée de l'auteur. Claude pose ses questions, puis écrit la présentation. L'auteur la colle sur le site : une conversation ordinaire ne peut rien nous envoyer, et il relit ainsi ce qu'il publie.

La présentation est en Markdown simple, 12 000 caractères au plus. Le site la dessine lui-même, comme du texte. Au lancement, elle devient le début de `PROJECT.md`.

Une personne garde cinq propositions au plus. Celles d'une personne bloquée redeviennent des brouillons.

## Créer un projet

| Étape | Action | En cas de reprise |
| --- | --- | --- |
| `saved` | Le responsable lance la proposition | |
| `repo` | Créer le dépôt | S'il existe déjà avec la marque de ce projet, le reprendre. Sinon, arrêter : le nom est pris. |
| `files` | Déposer le modèle | Comparer et n'ajouter que ce qui manque |
| `protected` | Poser les deux règles sur `main` | Remplacer les règles du même nom |
| `verified` | Relire les règles, puis ouvrir | |

La marque est le numéro du projet, écrit dans la description du dépôt.

Les deux règles ont été essayées sur le vrai GitHub le 22 décembre 2026 :

- **`only-commonyard`** : seule l'application peut modifier `main`, et seulement par une pull request.
- **`checks-without-exception`** : pull request et contrôles obligatoires, sans exception, même pour l'application et le propriétaire.

### Ce qu'on dit à Claude

On dit à Claude ce qu'il ne peut pas deviner, et rien de plus. Il sait déjà coder, tester et relire : lui expliquer comment faire le rend moins bon. Ces textes sont en anglais, sauf les consignes des tâches, que les gens lisent.

| Où | Contenu | Pour qui |
| --- | --- | --- |
| `CLAUDE.md` du projet | Le but, et cinq choses à savoir | Tout le monde. Claude le lit tout seul. |
| `PROJECT.md` du projet | La présentation, puis comment c'est rangé, comment le lancer, à quoi ressemble un bon morceau. Écrit par le créateur avec son Claude. | Tout le monde |
| `core/roles.ts` | Un court texte pour cadrer une idée, un pour trouver des tâches, un pour donner un avis sur un travail | Le premier pour l'auteur d'une proposition, les autres pour le responsable |

Un projet neuf n'est pas prêt : son `PROJECT.md` dit à Claude de s'arrêter. La page de gestion propose donc une première tâche déjà écrite, « Préparer le projet », que le responsable prend lui-même.

Pour cela, le responsable du site peut modifier `CLAUDE.md`, `PROJECT.md`, `.claude/` et `checks/` en faisant une tâche. Ces changements sont signalés à la relecture. Les contributeurs ne le peuvent pas, et personne ne peut modifier `.github/` de cette façon.

Les fichiers de départ sont dans `project-template/`. Seuls les documents sont remplis avec ce que l'auteur a écrit, jamais les programmes.

## Accès au dépôt

- Le responsable invite une personne sur le site. Elle peut alors prendre une tâche.
- Quand elle prend sa première tâche dans un projet, le site lui donne accès au dépôt. GitHub lui envoie une invitation, et « Mes tâches » lui demande de l'accepter.
- Quand elle est bloquée ou supprime son compte, l'accès est retiré tout de suite. Si GitHub ne répond pas, le site réessaie aux visites suivantes.

## Connexion

- On se connecte avec GitHub. Le site demande seulement l'identité, puis rend l'accès reçu à GitHub.
- La session est gardée dans un cookie que le code de la page ne peut pas lire. Elle dure 30 jours.
- Chaque action vérifie la personne, son rôle et si elle est bloquée. Cacher un bouton ne suffit pas.
- Le premier responsable est désigné par son identifiant GitHub dans la configuration du serveur.

## Quand quelque chose ne va pas

| Situation | Ce que la personne lit |
| --- | --- |
| Tâche prise entre-temps | « Quelqu'un vient de prendre cette tâche. En voici d'autres. » |
| Déjà une tâche en attente | « Tu as déjà une tâche en cours. Termine-la ou annule-la. » |
| Délai passé | La tâche apparaît dans « Avant », avec « Temps écoulé ». |
| Contrôle échoué | Le nom du contrôle, ce qui ne va pas, et une phrase à copier pour que Claude corrige |
| Fichier protégé modifié | « Ta contribution modifie des fichiers réservés au projet : … Demande à Claude de les remettre comme avant. » |
| GitHub ne répond pas | « GitHub ne répond pas. Ton travail n'est pas perdu, on réessaie. » |
| Invitation non acceptée | « Accepte d'abord l'invitation de GitHub », avec le lien |

## Tests unitaires

| N° | Partie | On vérifie | Besoins |
| --- | --- | --- | --- |
| U01 | États | Chaque ligne du tableau, et le refus de tous les autres passages | B10, B11, B12, B21 |
| U02 | Base | Les règles de la base : une tâche, une personne, projet non vérifié, journal | B02, B10, B12 |
| U03 | Code de réservation | Format, absence de caractères ambigus, lecture dans une description | B16, B17 |
| U04 | Reconnaissance | Mauvais auteur, mauvais dépôt, mauvaise branche, code terminé, deux codes | B17 |
| U05 | Consigne | Texte exact, accents, symboles, longueur maximale, lien | B13, B14 |
| U06 | Fichiers protégés | Ajout, modification, suppression, renommage depuis et vers un dossier protégé | B19 |
| U07 | Contrôles | Réussi, échoué, absent, annulé, en cours, venant d'une autre application | B18, B22 |
| U08 | Import de tâches | Ligne fausse, numéro en double, fichier vide : tout ou rien | B07 |
| U09 | Droits | Chaque action pour chaque rôle, et pour une personne bloquée | B04, B21, B28 |
| U10 | Image | Trop lourde, trop grande, faux format, image piégée | B20 |
| U11 | Création | Reprise à chaque étape, nom déjà pris | B01, B03, B05 |
| U12 | Textes | Un nom contenant du code s'affiche comme du texte | B09, B23, B24 |
| U14 | Présentation | Nettoyage, longueur, liens dangereux, texte étrange | B30 |
| U13 | Suppression du compte | Plus de nom ni de compte GitHub dans la base, travail gardé | B25 |

B06, B08, B15, B26 et B27 se vérifient aux niveaux au-dessus.

## Rangement du code

```text
app/               pages et actions du site
core/              règles pures : états, codes, consigne, droits (sans base ni réseau)
db/                base de données
github/            tout ce qui parle à GitHub ; les réglages de dépôts sont à part
worker/            suivi de GitHub et réservations expirées
project-template/  fichiers de départ d'un projet
```

## Où on en est

Les six étapes sont écrites et testées contre un GitHub simulé. Il reste à les essayer sur le vrai, avec l'application définitive. Sur l'ordinateur d'un développeur, des boutons font comme si Claude et les tests avaient répondu, pour essayer tout le parcours.

## Ordre de construction

1. **Règles et base** : `core/` et `db/`, avec U01 à U09.
2. **Voir** : connexion, projets et tâches, avec des données d'exemple.
3. **Réserver** : réservation, consigne, ouverture de Claude.
4. **Revenir** : suivi de GitHub, contrôles, correction.
5. **Accepter** : relecture, fusion, page des personnes.
6. **Créer** : nouveau projet depuis le site, puis Paris 3D.

Chaque étape est une ou plusieurs pull requests, avec ses tests.
