# Commonyard

Commonyard is a place where many people build free, useful software together, each with their own AI.

Someone proposes a project. It is cut into small tasks. You pick one, your own Claude does it, and the result is checked before it joins the project. Your name stays on what you built.

The first real project will be a 3D Paris that anyone can visit, where each person builds a street.

## Where we are

This has only just started. The [plan](docs/README.md) is written (in French for now), and the site is being built. On your own computer, you can already try everything with invented projects: take a task, review work (sign in as Alex), and create a project.

In parallel, we are testing the one thing everything else depends on: can someone who has never seen this repository click a link, let their Claude do a small task, and have the result come back here?

That test is in [`test-street`](test-street/README.md). You can try it.

## Try the site on your computer

You need Node.js 22.18 or later. Nothing else to install or configure.

```
npm ci
npm run dev
```

Then open http://localhost:3000. The projects and people are invented, and everything is forgotten when you stop it.

## Planned for the first version

1. Create a project from a form.
2. Show its tasks.
3. Reserve a task for someone and open their Claude on it.
4. Check what comes back. A person accepts or refuses it.
5. Show the result, with the name of whoever made it.

## Licence

[AGPL v3](LICENSE). You can use, change and share this code. If you run a changed version as an online service, you must share your changes too.
