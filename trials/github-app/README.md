# Trial: can a GitHub App run a project's repository?

**This folder is temporary.** It answers one question from `docs/02-architecture.md` before we write the real code: can our app create a repository, protect it, and be the only one able to merge?

You need Node.js 22 or later, and to own the Commonyard organization.

```
node trials/github-app/try-app.mjs
```

1. Open the address it prints and press the button. GitHub shows the app and its permissions: read them, then create it.
2. Install it on Commonyard.
3. Come back to the terminal. The trial starts by itself.

It creates one public repository named `trial-...`, runs the tests there and prints the results. It touches no other repository.

At the end, it asks you to try merging one pull request yourself. GitHub must refuse.

To delete the trial repositories afterwards:

```
node trials/github-app/try-app.mjs --clean
```

## The key

The app's private key is saved on your computer, in `.commonyard/trial-app.json` inside your home folder, outside this repository. Never commit it, send it to anyone or paste it into a chat. The key can manage every repository the app is installed on.

When the trial is over, delete the app in the organization's settings (Developer settings, GitHub Apps), then delete that file.
