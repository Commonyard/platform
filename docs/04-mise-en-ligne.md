# 4. Mettre le site en ligne

Le site a besoin de deux choses : un hébergement qui fait tourner Node.js 22.18 ou plus, et une base PostgreSQL. Rien d'autre. On peut changer d'hébergeur sans toucher au code.

Notre choix, gratuit : **Netlify** pour le site, **Neon** pour la base. En secours : Vercel pour le site.

## Les réglages

| Nom | Valeur | Secret |
| --- | --- | --- |
| `SITE_URL` | L'adresse du site, par exemple `https://commonyard.netlify.app` | |
| `DATABASE_URL` | L'adresse de la base. Chez Neon, prendre celle qui contient `-pooler`. | Oui |
| `GITHUB_ORGANIZATION` | L'organisation qui possède les projets. Sans rien : `Commonyard`. | |
| `GITHUB_APP_ID` | Le numéro de l'application GitHub | |
| `GITHUB_PRIVATE_KEY` | Sa clé privée, sur une ligne, avec `\n` à la place des retours à la ligne | Oui |
| `GITHUB_CLIENT_ID` | Le « Client ID » de la même application, pour la connexion | |
| `GITHUB_CLIENT_SECRET` | Le « Client secret » de la même application | Oui |
| `GITHUB_WEBHOOK_SECRET` | Un long texte au hasard, le même que dans l'application GitHub | Oui |
| `OWNER_GITHUB_ID` | Le numéro du compte GitHub du premier responsable | |

Un secret ne se met que dans les réglages de l'hébergeur : jamais dans le dépôt, ni dans une conversation.

Pour la version d'essai, avec des projets inventés : `SITE_DEMO=public` et `SITE_URL`, sans `DATABASE_URL`.

La base se met à jour toute seule au premier démarrage.

## L'application GitHub

À créer dans les réglages de l'organisation.

- **Adresse de retour** : `https://adresse-du-site/connexion/retour`
- **Webhook** : activé, vers `https://adresse-du-site/github`, avec le secret choisi plus haut.
- **Droits sur les dépôts** : Administration, Contents, Pull requests et Workflows en écriture ; Actions et Checks en lecture.
- **Messages à recevoir** : Pull request, Check suite.
- **Installation** : seulement sur cette organisation, pour tous les dépôts.

Pour vérifier : dans « Advanced », les derniers messages envoyés doivent avoir reçu la réponse 202. 401 veut dire que les deux secrets sont différents, 404 que le secret manque sur le site.

## Publier quand on le décide

Chez Netlify, chaque mise en ligne prend des crédits. Les aperçus n'en prennent pas. On ne publie donc pas à chaque fusion :

- `main` contient le travail accepté. Netlify en fait un aperçu gratuit.
- `live` contient ce que les visiteurs voient.

Dans Netlify, « Build & deploy », « Branches » : branche de production `live`, et `main` dans les branches à déployer.

Pour publier : `git push origin main:live`, ou une pull request de `main` vers `live`.

## Ailleurs que chez Netlify

```
npm ci
npm run build
npm start
```

Le site écoute sur le port 3000. Il faut mettre une adresse en `https` devant. `netlify.toml` est le seul fichier propre à Netlify, et il ne gêne pas ailleurs.
