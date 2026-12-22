---
name: faire-une-tache
description: Faire une tâche Commonyard du début à la fin, de la lecture de la consigne à la pull request. À utiliser pour toute tâche de ce projet, et pour corriger un travail déjà envoyé.
---

# Faire une tâche

## 1. Comprendre

- Lis la consigne en entier, puis `PROJET.md`.
- Ouvre l'exemple indiqué dans `PROJET.md` et le travail le plus proche du tien. Ton résultat doit sembler fait par la même équipe.
- Écris pour toi la liste de ce que la consigne demande. Tu la reprendras à la fin.
- S'il manque une information, cherche-la dans le projet. Si elle n'y est pas, prends le choix le plus simple et dis-le dans la pull request. Si le choix change vraiment le résultat, demande à la personne.

## 2. Faire

- Reste dans les fichiers prévus pour ta tâche. Si tu dois toucher un fichier partagé, change le moins possible.
- Réutilise ce qui existe. Ne réécris pas une fonction qui est déjà là.
- Un autre Claude lira ton code : des noms clairs, pas de code mort, pas de commentaire évident.

## 3. Vérifier

- Lance `node checks/run.mjs .` et corrige jusqu'à lire « Tout va bien ».
- Lance le projet comme l'explique `PROJET.md` et regarde le résultat. S'il se voit, fais une image et regarde-la vraiment.
- Reprends ta liste du début, point par point.
- Relis tes changements avec `git diff main`. Retire tout ce qui ne sert pas à la tâche.

Un contrôle échoue et tu penses qu'il a tort ? Ne le contourne pas. Explique pourquoi dans la pull request.

## 4. Envoyer

Ouvre une seule pull request vers `main`, avec dans la description :

- ce que tu as fait, en deux ou trois phrases simples ;
- ce que tu as essayé ;
- ce que tu n'as pas pu vérifier, ou les choix que tu as faits ;
- la ligne `Commonyard: …` de la consigne, seule sur sa ligne.

Puis dis à la personne que c'est envoyé et qu'elle peut suivre la suite dans « Mes tâches ».

## Corriger

Si on te demande une correction, reste dans la même pull request. Corrige seulement ce qui est demandé, puis refais l'étape 3.
