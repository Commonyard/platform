# 1. Besoins de la première version

## Le but

Prouver une chose : une dizaine de personnes peuvent construire ensemble un vrai logiciel, chacune avec sa propre IA, sans rien installer.

La première version est réussie si le projet Paris 3D est créé depuis le site, et si 10 personnes y ont chacune construit quelque chose qui a été accepté.

## Les personnes

- **Visiteur** : regarde les projets. Pas de compte.
- **Contributeur** : prend une tâche et la fait faire par son Claude. Il peut aussi proposer un projet. Il a un compte GitHub et un Claude payant.
- **Responsable** : lance les projets et accepte ou refuse le travail. Dans cette version, c'est Edgar seul.

## Les mots

- **Proposition** : une idée de projet et sa présentation. Elle n'a pas de dépôt.
- **Projet** : un logiciel en construction. Il a son propre dépôt GitHub.
- **Tâche** : un petit morceau à faire en une fois. Pour Paris, par exemple une rue.
- **Réservation** : une tâche mise de côté pour une personne, pendant un temps limité.
- **Contribution** : le travail renvoyé, sous forme de pull request.

## Ce que le site doit faire

Chaque besoin a un test. Le besoin est rempli quand son test réussit.

### Créer un projet

| N° | Besoin | Test |
| --- | --- | --- |
| B30 | Une personne invitée propose un projet : un nom et une phrase, puis elle le cadre dans son propre Claude et colle la présentation sur le site. Tout le monde peut la lire. Aucun dépôt n'est créé. | Proposer un projet, le cadrer, le publier : on le lit en navigation privée, et rien n'existe chez GitHub. |
| B01 | Le responsable lance un projet proposé, après avoir lu sa présentation. Le site crée le dépôt GitHub public, sous licence AGPL, avec la présentation dedans. | Lancer une proposition. Le dépôt existe, avec la licence, un README, les règles pour les IA et les contrôles. |
| B02 | Le dépôt créé est protégé dès le départ. | Essayer d'envoyer du code directement sur `main` avec un compte contributeur : c'est refusé. |
| B03 | Si la création échoue en route, le responsable voit où ça a bloqué et peut reprendre. | Couper l'accès à GitHub pendant la création, le rétablir, reprendre : un seul dépôt existe et il est complet. |
| B04 | Seul le responsable peut lancer un projet. | Avec un compte contributeur, le bouton n'apparaît pas et l'action directe est refusée. |
| B05 | Un deuxième projet, sans rapport avec Paris, se crée sans changer le code du site. | Créer un petit projet différent et y faire accepter une contribution. |

### Montrer les tâches

| N° | Besoin | Test |
| --- | --- | --- |
| B06 | Un visiteur voit les projets, leur avancement et leurs tâches sans se connecter. | Ouvrir le site en navigation privée et trouver une tâche libre. |
| B07 | Le responsable ajoute des tâches une par une ou en une seule liste. | Importer 50 tâches, dont une mal écrite : elle est signalée, et rien n'est importé à moitié. |
| B08 | Une tâche dit ce qu'il faut faire et ce qui est attendu, en mots simples. | Une personne extérieure lit une tâche et explique ce qui est demandé, sans aide. |

### Réserver et lancer son Claude

| N° | Besoin | Test |
| --- | --- | --- |
| B09 | Le contributeur se connecte avec GitHub et choisit le nom affiché sur son travail. | Choisir un pseudo : c'est lui qui apparaît partout sur le site, pas le vrai nom. |
| B10 | Il réserve une tâche libre. Deux personnes ne peuvent pas avoir la même. | Deux comptes réservent la même tâche au même moment : un seul l'obtient, l'autre reçoit un message clair. |
| B11 | Une réservation dure 4 heures. Sans contribution, la tâche redevient libre. | Réserver, laisser passer le délai : la tâche est de nouveau libre. |
| B29 | Pour l'instant, on participe sur invitation. Le responsable voit qui s'est inscrit et choisit qui inviter. | S'inscrire sans invitation et tenter de prendre une tâche : refus, avec l'explication. Être invité : ça marche. |
| B12 | Il ne peut pas garder deux tâches sans avoir rien renvoyé, ni en avoir plus de trois en cours. Il peut annuler. | Tenter une deuxième réservation sans avoir rien renvoyé : refus. Renvoyer ou annuler la première : la deuxième marche. À la quatrième en cours : refus. |
| B13 | Avant de lancer, il lit la consigne complète et sait que Claude affichera un message de prudence, et que la tâche utilisera son quota. | Vérifier que la consigne affichée est exactement celle envoyée à Claude. |
| B14 | Un bouton ouvre Claude avec le dépôt et la consigne déjà remplis. | Cliquer : il ne reste qu'à appuyer sur Envoyer. |
| B15 | Le site ne demande et ne garde jamais un mot de passe ou un accès Claude. | Relire les écrans et la base de données : rien de ce type n'existe. |

### Contrôler ce qui revient

| N° | Besoin | Test |
| --- | --- | --- |
| B16 | Le site reconnaît la contribution et la relie à la bonne tâche. | Ouvrir une pull request depuis la tâche réservée : son état change sur le site en moins d'une minute. |
| B17 | Une contribution sans réservation, ou faite par quelqu'un d'autre, n'est pas reliée à la tâche. | Un autre compte utilise le même numéro de tâche : la tâche ne change pas. |
| B18 | Les contrôles se lancent seuls et le résultat s'affiche en mots simples. | Envoyer une contribution fausse : le contributeur comprend quoi corriger. |
| B19 | Une contribution ne peut pas modifier les contrôles qui la jugent. | Modifier un contrôle dans la contribution : elle est refusée. |
| B20 | Le responsable voit une image du résultat, si le projet le permet. | Envoyer une rue : son image apparaît à côté de la contribution. |
| B21 | Le responsable accepte, demande une correction ou refuse avec une raison. Personne d'autre ne le peut. | Un contributeur invité au dépôt essaie d'accepter une contribution : c'est refusé, sur le site et sur GitHub. |
| B22 | Rien n'est accepté si un contrôle a échoué ou si le code a changé après la relecture. | Ajouter un changement juste avant l'acceptation : le site demande de relire. |

### Montrer le résultat

| N° | Besoin | Test |
| --- | --- | --- |
| B23 | Une contribution acceptée apparaît sur la page du projet avec le nom choisi. | Accepter une contribution et ouvrir la page en navigation privée. |
| B24 | Chaque contributeur a une page qui montre ce qu'il a construit. | Ouvrir la page d'une personne qui a deux contributions acceptées : on voit les deux. |
| B25 | Un contributeur peut supprimer son compte. Son travail reste, sans son nom sur le site. | Supprimer un compte : le nom disparaît du site. Il est prévenu que l'historique GitHub, lui, reste public. Un compte bloqué puis supprimé reste bloqué s'il revient. |

### Pour tout le site

| N° | Besoin | Test |
| --- | --- | --- |
| B26 | Le site marche sur téléphone et au clavier. | Réserver une tâche sur un téléphone, puis avec le clavier seul. |
| B27 | Si GitHub ne répond pas, le site reste consultable et rattrape son retard ensuite. | Couper GitHub, ouvrir une pull request, rétablir : le site se remet à jour. |
| B28 | Le responsable peut arrêter un projet ou bloquer une personne immédiatement. | Bloquer un compte : il ne peut plus rien réserver, et son accès au dépôt est retiré. |

## Ce qu'on ne fait pas encore

- les votes sur les projets proposés ;
- les niveaux de confiance ;
- les IA qui découpent, répartissent ou relisent ;
- le travail lancé tout seul la nuit ;
- les autres IA que Claude Code ;
- l'ouverture à tous sans invitation.

## Ce qui n'est pas encore prouvé

- **Le retour d'un inconnu.** Le lien a été essayé seulement par le propriétaire du dépôt. Pour cette version, les contributeurs sont invités sur le dépôt du projet. À essayer avec une première personne invitée avant de coder B14 et B16.
- **Les règles d'Anthropic.** Chaque personne lance elle-même son propre Claude, ce qui paraît conforme aux règles publiées. À faire confirmer avant d'ouvrir au public.
