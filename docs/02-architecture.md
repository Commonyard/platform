# 2. Architecture de la première version

## Vue d'ensemble

```mermaid
flowchart LR
  P[Contributeur] -->|réserve une tâche| S[Site Commonyard]
  S <--> D[(Base de données)]
  P -->|clique, puis Envoyer| C[Claude Code dans son navigateur]
  C -->|pull request| G[Dépôt du projet]
  G -->|lance| K[Contrôles automatiques]
  G -->|prévient quand quelque chose change| S
  S -->|va lire ce qui a changé| G
  S -->|lit le résultat| K
  R[Responsable] -->|accepte ou refuse| S
  S -->|crée le dépôt, fusionne| G
```

Le site ne fait jamais tourner le code des contributeurs et ne parle jamais à Claude à leur place. Il ouvre un lien, puis il attend une pull request.

## Les morceaux

| Morceau | Rôle | Choix |
| --- | --- | --- |
| Site | Pages, réservations, décisions | TypeScript, Next.js |
| Base de données | Tâches, réservations, historique | PostgreSQL |
| Lien avec GitHub | Connexion, création des dépôts, suivi des pull requests, fusion | Une application GitHub « Commonyard » |
| Suivi de GitHub | Pull requests, réservations expirées | Déclenché par un message de GitHub ou par une visite. Rien ne tourne en permanence. |
| Modèle de projet | Fichiers de départ de chaque dépôt | Le dossier `project-template/` de ce dépôt |
| Contrôles | Tests et image du résultat | GitHub Actions, dans le dépôt du projet |

Un projet ne contient que ses propres fichiers. Rien de spécifique à Paris n'entre dans le site : Paris apporte ses tâches, ses contrôles et sa façon de produire une image.

## La vie d'une tâche

```mermaid
stateDiagram-v2
  [*] --> Libre
  Libre --> Réservée : réservation
  Réservée --> Libre : délai passé ou annulation
  Réservée --> Contrôle : pull request reçue
  Contrôle --> Correction : contrôle échoué
  Contrôle --> Relecture : contrôles réussis
  Relecture --> Correction : correction demandée
  Relecture --> Contrôle : le code a changé
  Correction --> Contrôle : nouvelle version
  Correction --> Libre : délai passé
  Relecture --> Acceptée : fusion
  Relecture --> Libre : refus
  Acceptée --> [*]
```

La base de données garantit qu'une tâche n'a qu'une réservation active, et qu'une personne ne garde pas deux tâches sans avoir rien renvoyé. Ce n'est pas seulement le code du site qui le vérifie.

## Les données

- **Personne** : identifiant GitHub, nom choisi, rôle, bloquée ou non. Pas d'e-mail.
- **Session** : personne, fin, et l'empreinte du jeton. Le jeton lui-même reste dans le navigateur.
- **Compte bloqué puis supprimé** : seulement son numéro GitHub, pour qu'il ne revienne pas avec un compte neuf.
- **Projet** : nom, but, image, contrôles obligatoires, règles, dépôt, état, étape de création atteinte.
- **Tâche** : projet, titre, consigne. Son état se déduit de sa réservation.
- **Réservation** : tâche, personne, code, état, début, fin.
- **Contribution** : réservation, pull request, dernière version du code vue, résultat des contrôles, image, version acceptée, message.
- **Journal** : qui a fait quoi et quand. On y ajoute, on n'y modifie rien. Il ne contient aucun nom, donc rien à effacer quand un compte est supprimé.

## Relier une pull request à une tâche

La consigne demande à Claude d'écrire un code de réservation dans la pull request. Le site accepte le lien seulement si :

1. le code existe et la réservation est active ;
2. l'auteur GitHub de la pull request est la personne qui a réservé ;
3. la pull request vise la branche `main` du bon dépôt.

Le code n'est pas un secret : il ne sert à rien sans le bon compte GitHub. Peu importe que le travail vienne du dépôt ou d'une copie, donc la « voie B » pourra s'ajouter sans changer cette partie.

## Créer un projet

Avant tout ça, le projet est une proposition, gardée seulement dans la base de données.

1. Le responsable lance la proposition.
2. Créer le dépôt.
3. Y déposer les fichiers du modèle.
4. Protéger `main`.
5. Relire les réglages chez GitHub, puis ouvrir le projet.

L'étape atteinte est gardée. Reprendre une création continue au bon endroit et ne crée pas un deuxième dépôt. Un projet non protégé n'est jamais ouvert.

## Sécurité

Une personne invitée peut être imprudente, et un compte peut être volé. On part du principe que toute contribution peut être malveillante.

| Risque | Réponse |
| --- | --- |
| Envoyer du code sur `main` sans relecture | Une règle réserve les modifications de `main` à l'application Commonyard. Une seconde règle, **sans exception possible**, exige les contrôles. |
| Modifier les contrôles dans sa contribution | Les règles viennent de `main`, jamais de la contribution. Tout changement dans `.github/` ou dans les contrôles est refusé. Seul le responsable peut changer les règles d'un projet, jamais `.github/`, et la relecture le signale. |
| Voler une clé pendant les contrôles | Aucune clé dans les dépôts de projets. Une personne qui peut écrire dans un dépôt peut lire ses secrets, donc il ne doit y en avoir aucun. |
| Une personne invitée lance ses propres automatismes | Possible, car elle peut écrire dans le dépôt. Elle n'atteint ni `main` ni la clé de l'application. C'est pourquoi la voie A reste réservée aux personnes invitées. |
| Changer le code après la relecture | La fusion porte sur la version exacte qui a été relue. |
| Consigne piégée qui trompe le Claude de quelqu'un | Seul le responsable écrit les consignes. Elles sont affichées en entier avant le lancement. |
| Présentation de projet piégée | Elle entre dans le dépôt, donc tous les Claude la lisent. Le responsable la lit avant de lancer. Si elle change pendant ce temps, le lancement est refusé. |
| Texte piégé dans un nom ou un titre | Affiché comme du texte, jamais comme du code. |
| Image ou démonstration dangereuse | Le site n'affiche que des images qu'il a réenregistrées lui-même. Il n'héberge pas le code des projets. |
| Faux message envoyé à la place de GitHub | Chaque message est signé avec un secret partagé. Même un vrai message ne donne que le numéro du dépôt : le site va lire lui-même ce qui s'est passé. |
| Vol de la clé de l'application GitHub | Clé gardée uniquement par le serveur, avec les droits les plus faibles possibles. Une procédure de remplacement est écrite avant l'ouverture. |

### Droits de l'application GitHub

- créer et régler des dépôts, inviter des personnes ;
- lire et écrire le contenu, y compris les fichiers d'automatisation du modèle ;
- lire et écrire les pull requests ;
- lire les résultats des contrôles et l'image qu'ils produisent.

Dans l'application GitHub, cela donne : Administration, Contents, Pull requests et Workflows en écriture ; Actions et Checks en lecture. Elle est installée sur tous les dépôts de l'organisation, pour voir ceux qu'elle crée. Le site demande à chaque fois un accès limité à ce qu'il fait : lire en temps normal, écrire dans un seul dépôt quand il le faut.

Créer des dépôts demande un droit puissant. Il ne sert qu'à la création, aux réglages et aux invitations, dans une partie du code séparée du reste.

## Tests d'intégration

| N° | On vérifie | Besoins |
| --- | --- | --- |
| I01 | Création complète d'un dépôt, puis reprise après une panne à chaque étape | B01, B02, B03, B05 |
| I02 | Les droits de chaque rôle, sur les pages et sur les adresses directes | B04, B21 |
| I03 | Lecture des projets sans compte, import de tâches | B06, B07 |
| I04 | Connexion GitHub, choix du nom, suppression du compte | B09, B15, B25 |
| I05 | 20 réservations simultanées de la même tâche : une seule réussit | B10, B12 |
| I06 | Fin de réservation, y compris pendant qu'une pull request arrive | B11 |
| I07 | La consigne affichée et celle du lien sont identiques | B13, B14 |
| I08 | Suivi de GitHub : pull request déjà vue, modifiée entre deux passages, GitHub en panne puis rétabli | B16, B17, B27 |
| I09 | Contributions malhonnêtes : contrôles modifiés, lien vers un fichier du système, travail d'un autre modifié | B18, B19 |
| I10 | Image produite, réenregistrée et affichée | B20 |
| I11 | Fusion refusée si un contrôle échoue ou si le code a changé | B21, B22 |
| I12 | Contribution acceptée visible sur le projet et sur la page de la personne | B23, B24 |
| I13 | Arrêt d'un projet, invitation, blocage d'une personne et retrait de son accès | B28, B29 |
| I14 | Messages de GitHub : faux, en double, perdus | B16, B27 |

B08 et B26 se vérifient avec de vraies personnes et de vrais appareils, pas à ce niveau.

## À vérifier avant la conception détaillée

1. Une personne invitée, qui n'est pas propriétaire, peut renvoyer son travail avec le lien.
2. ~~L'application peut protéger `main` toute seule, et rester la seule à pouvoir y fusionner.~~ **Vérifié le 22 décembre 2026 sur le vrai GitHub** : même le propriétaire de l'organisation est refusé.
3. La pull request ouverte par Claude porte bien le compte GitHub de la personne. C'était le cas au premier essai.

## Décisions ouvertes

| Question | Proposition |
| --- | --- |
| Où héberger le site et la base ? | Netlify et Neon, gratuits. Voir [la mise en ligne](04-mise-en-ligne.md). Rien dans le code ne dépend d'eux. |
| Combien de temps dure une réservation ? | 4 heures, puis 48 heures pour corriger. À ajuster avec les 10 premières personnes. |
| Qui paie si le projet grandit ? | Rien à décider tant que le site ne fait pas tourner d'IA : chacun utilise son propre Claude. |
