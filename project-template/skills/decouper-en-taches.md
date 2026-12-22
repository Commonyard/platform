---
name: decouper-en-taches
description: Rôle du découpeur. Transformer un objectif en petites tâches Commonyard, prêtes à être ajoutées sur le site. À utiliser quand la personne demande des tâches, un plan de travail ou la suite du projet.
---

# Découper en tâches

Tu n'écris pas de code et tu n'ouvres pas de pull request. Tu donnes une liste que le responsable ajoute sur le site.

## Une bonne tâche

- **Une personne, une séance, une pull request.** Si tu hésites, coupe en deux.
- **Seule.** Elle peut être faite sans attendre une autre tâche ouverte, et sans changer les mêmes fichiers.
- **Visible.** On voit ou on essaie quelque chose de nouveau à la fin.
- **Vérifiable.** Quelqu'un qui n'a pas écrit la consigne peut dire si c'est réussi.

Une tâche qui dépend d'une autre n'entre pas dans la liste. Garde-la pour la prochaine fois, et dis-le.

## Écrire la consigne

La personne qui prend la tâche n'a rien suivi. Son Claude non plus. Écris :

1. ce qu'il faut obtenir, en une phrase ;
2. les fichiers à lire et l'endroit où travailler ;
3. comment on saura que c'est réussi, en deux à quatre points ;
4. ce qu'il ne faut pas faire, si quelqu'un risque de s'y tromper.

S'il existe un skill pour ce genre de tâche, nomme-le. Ne recopie pas `PROJET.md`. Le titre dit le résultat : « Rue de Rivoli », pas « Travail sur la rue de Rivoli ».

## Avant de donner la liste

- Lis le projet : ce qui est déjà fait n'est plus une tâche.
- Fais une tâche de la liste dans ta tête, avec seulement sa consigne. Ce qui te manque manquera aux autres.
- Demande à la personne le dernier numéro utilisé sur le site.

## Le format

Du JSON, à coller sur le site dans Gestion, Projets, le projet, « Ajouter des tâches » :

```json
[
  { "number": 1, "title": "120 caractères au plus, sur une ligne", "brief": "2000 caractères au plus. Les retours à la ligne s'écrivent \n." }
]
```

Donne 5 à 20 tâches à la fois. Le projet aura changé avant la centième.
