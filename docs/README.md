# Documentation de Commonyard

La première version suit un cycle en V : on écrit d'abord ce qu'on veut, puis on vérifie dans l'autre sens que c'est bien ce qu'on a obtenu.

| On écrit | On vérifie avec | État |
| --- | --- | --- |
| [1. Besoins](01-besoins.md) | Tests d'acceptation : une vraie personne fait le parcours | Validé |
| [2. Architecture](02-architecture.md) | Tests d'intégration : les morceaux marchent ensemble | Validé |
| [3. Conception détaillée](03-conception.md) et [base de données](../db/migrations/001_first_version.sql) | Tests unitaires : chaque fonction marche seule | À relire |
| 4. Code | | Après 3 |

Pour installer et publier le site : [4. Mettre le site en ligne](04-mise-en-ligne.md).

Règle : si un besoin change, on modifie son texte **et** son test dans la même pull request.

Ces documents sont en français le temps du cadrage. Ils seront traduits en anglais avant d'inviter des contributeurs.
