// Small local server, for viewing the street on your own machine only.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { checkBuilding } from './lib/building.mjs';

const at = (p) => new URL(p, import.meta.url);
const FILES = {
  '/': ['site/index.html', 'text/html'],
  '/street.js': ['site/street.js', 'text/javascript'],
  '/three.module.js': ['node_modules/three/build/three.module.js', 'text/javascript'],
  '/three.core.js': ['node_modules/three/build/three.core.js', 'text/javascript'],
};

async function buildings() {
  const list = [];
  for (const name of (await readdir(at('buildings/'))).sort()) {
    const text = await readFile(at(`buildings/${name}`), 'utf8');
    if (checkBuilding(name, text).length === 0) list.push(JSON.parse(text));
  }
  return JSON.stringify(list);
}

createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  try {
    const [body, type] = path === '/buildings' ? [await buildings(), 'application/json']
      : FILES[path] ? [await readFile(at(FILES[path][0])), FILES[path][1]] : [];
    if (!type) return res.writeHead(404).end('Not found');
    res.writeHead(200, { 'content-type': `${type}; charset=utf-8` }).end(body);
  } catch (error) {
    console.error(error.message);
    res.writeHead(500).end('Something went wrong. Did you run "npm install"?');
  }
}).listen(4173, '127.0.0.1', () => console.log('Open http://localhost:4173'));
