// Vérifie un travail. Utilisation : node checks/run.mjs <dossier à vérifier> [image à produire]
//
// Pour ajouter les vérifications propres au projet, crée checks/project.mjs :
//   export default async function check(folder, picturePath) { return ['ce qui ne va pas']; }
// Une liste vide veut dire que tout va bien. L'image est facultative. Elle aide la personne qui relit.
import { existsSync, lstatSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const MAX_FILE = 5 * 1024 * 1024;
const folder = resolve(process.argv[2] ?? '.');
const picture = resolve(process.argv[3] ?? 'picture.png');
const problems = [];

function look(directory) {
  for (const name of readdirSync(directory)) {
    if (name === '.git' || name === 'node_modules') continue;
    const path = join(directory, name);
    const file = lstatSync(path);
    if (file.isDirectory()) look(path);
    else if (!file.isFile()) problems.push(`${relative(folder, path)} : seuls les fichiers normaux sont acceptés`);
    else if (file.size > MAX_FILE) problems.push(`${relative(folder, path)} : plus de 5 Mo`);
  }
}
look(folder);

const own = new URL('./project.mjs', import.meta.url);
if (!problems.length && existsSync(own)) problems.push(...await (await import(own)).default(folder, picture));

for (const problem of problems) console.log(`- ${problem}`);
console.log(problems.length ? `${problems.length} problème(s)` : 'Tout va bien');
process.exitCode = problems.length ? 1 : 0;
