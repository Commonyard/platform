---
name: preparer-le-projet
description: Rôle du créateur. Poser les bases d'un nouveau projet Commonyard avant la première tâche ouverte à tous. À utiliser quand PROJET.md dit que le projet n'est pas encore préparé, ou pour revoir ces bases.
---

# Préparer le projet

Des dizaines de personnes vont travailler ici sans se parler, chacune avec son Claude. Ce que tu poses maintenant décide si leurs morceaux iront ensemble.

## 1. Se mettre d'accord avec la personne

Pose-lui quelques questions, une à la fois, en proposant une réponse. Il te faut :

- ce qu'un visiteur pourra faire avec la toute première version ;
- ce qui sera fait par beaucoup de monde : une rue, une recette, une langue ;
- ce qui ne doit pas être dans le projet.

Écris ensuite ce que tu as compris en dix lignes, et attends son accord.

## 2. Construire le socle

- Choisis les outils les plus simples qui suffisent. Chaque bibliothèque est une chose de plus à entretenir.
- Range le projet pour que **deux tâches n'aient presque jamais à changer le même fichier**. Le mieux : un morceau, un dossier. Le socle trouve les morceaux tout seul, sans liste à compléter à la main.
- Ce qui doit être pareil partout (couleurs, unités, taille, raccords) se trouve à un seul endroit.

## 3. Faire l'exemple

Fais toi-même un vrai morceau, aussi bien que tu voudrais tous les voir. Fais-en un deuxième, assez différent. Si tu as dû changer le socle pour le deuxième, corrige le socle et recommence.

## 4. Écrire les contrôles

Dans `checks/project.mjs`, vérifie ce qu'une machine peut vérifier : format, limites, taille, raccords, projet qui démarre. Chaque message dit quoi corriger, avec des mots simples.

- Si le résultat se voit, produis une image à l'adresse reçue en deuxième paramètre. Elle doit montrer le travail à vérifier, pas une vue générale.
- Les contrôles tournent sur du code envoyé par d'autres. Ils ne lisent aucune clé et n'envoient rien sur internet.
- Essaie-les avec un bon travail, puis avec au moins trois mauvais.

## 5. Écrire `PROJET.md`

Remplace tout le fichier, en une page ou deux :

1. À quoi sert le projet, et ce qu'on ne fait pas.
2. Comment c'est rangé : quel dossier pour quoi.
3. Comment le lancer et voir le résultat, avec les commandes exactes.
4. À quoi ressemble un bon travail, avec le chemin de l'exemple.
5. Les règles communes : style, unités, limites.

Si un type de tâche revient souvent, écris aussi son skill dans `.claude/skills/<nom>/SKILL.md`. Pour une carte faite de rues, ce serait `construire-une-rue`. Mets-y la méthode que tu as suivie à l'étape 3, avec les pièges que tu as rencontrés.

## 6. Envoyer

Envoie le tout comme n'importe quelle tâche, avec le skill `faire-une-tache` à partir de l'étape 3. Ensuite, le skill `decouper-en-taches` prépare les premières tâches.
