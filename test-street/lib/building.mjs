// Rules for one building. Buildings are data only: nothing in them is ever run.
export const LOTS = 12;
const COLOR = /^#[0-9a-f]{6}$/i;
const ROOFS = ['flat', 'gable', 'mansard'];
const FIELDS = ['lot', 'author', 'floors', 'wall', 'shutters', 'door', 'roof', 'balconies', 'shop'];
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const isLabel = (v, max) =>
  typeof v === 'string' && v.trim() === v && v.length >= 1 && v.length <= max && !/[\p{C}<>]/u.test(v);

export const fileName = (lot) => `lot-${String(lot).padStart(2, '0')}.json`;

/** Returns the list of problems. An empty list means the building is valid. */
export function checkBuilding(name, text) {
  if (text.length > 2000) return ['the file is larger than 2000 characters'];
  let b;
  try {
    b = JSON.parse(text);
  } catch {
    return ['the file is not valid JSON'];
  }
  if (!isObject(b)) return ['the file must contain one JSON object'];

  const problems = [];
  const need = (ok, message) => ok || problems.push(message);
  for (const f of FIELDS) need(Object.hasOwn(b, f), `"${f}" is missing`);
  for (const f of Object.keys(b)) need(FIELDS.includes(f), `"${f}" is not a known field`);
  need(isInt(b.lot, 1, LOTS), `"lot" must be a whole number from 1 to ${LOTS}`);
  need(name === fileName(b.lot), `the file name must match the plot (expected ${fileName(b.lot)})`);
  need(isLabel(b.author, 40), '"author" must be 1 to 40 characters of plain text');
  need(isInt(b.floors, 2, 7), '"floors" must be a whole number from 2 to 7');
  for (const f of ['wall', 'shutters', 'door']) need(COLOR.test(b[f]), `"${f}" must be a colour like #e8dcc4`);
  need(ROOFS.includes(b.roof), `"roof" must be one of: ${ROOFS.join(', ')}`);
  need(typeof b.balconies === 'boolean', '"balconies" must be true or false');
  if (b.shop !== null) {
    const ok = isObject(b.shop) && Object.keys(b.shop).sort().join() === 'color,name'
      && isLabel(b.shop.name, 24) && COLOR.test(b.shop.color);
    need(ok, '"shop" must be null or { "name": 1 to 24 characters, "color": "#rrggbb" }');
  }
  return problems;
}

/**
 * A pull request that touches a building may only add that one building.
 * `changes` is a list of { status, path }, as given by `git diff --name-status`.
 */
export function checkScope(changes) {
  const dir = 'test-street/buildings/';
  if (!changes.some((c) => c.path.startsWith(dir))) return [];
  if (changes.length === 1 && changes[0].status === 'A') return [];
  return ['a pull request that touches a building must add one new building file and change nothing else'];
}
