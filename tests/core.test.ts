import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brief, claudeLink, type Work } from '../core/brief.ts';
import { verdict, type CheckRun } from '../core/checks.ts';
import { codeLine, newCode, readCode } from '../core/code.ts';
import { blocks, MAX_DOC, readDoc } from '../core/doc.ts';
import { frameLink, framePrompt, reviewLink, reviewPrompt, splitLink, splitPrompt } from '../core/roles.ts';
import { belongsTo, protectedChanges } from '../core/pull.ts';
import { next, TIME_TO_CORRECT, type Event, type Status } from '../core/reservation.ts';
import { may, type Action, type Person } from '../core/rights.ts';
import { MAX_TASKS, readTasks } from '../core/tasks.ts';

const now = new Date('2027-01-10T12:00:00Z');
const later = (ms: number) => new Date(now.getTime() + ms);

test('U01 every step of a reservation, and nothing else', () => {
  const statuses: Status[] = ['reserved', 'checking', 'correction', 'review'];
  // One column per status above. "-" means the event is refused.
  const table: Record<Exclude<Event, 'expired'>, string[]> = {
    pull_received: ['checking', '-', '-', '-'],
    checks_passed: ['-', 'review', '-', '-'],
    checks_failed: ['-', 'correction', '-', '-'],
    code_changed: ['-', 'checking', 'checking', 'checking'],
    correction_asked: ['-', '-', '-', 'correction'],
    accepted: ['-', '-', '-', 'end:accepted'],
    refused: ['-', '-', '-', 'end:refused'],
    cancelled: Array(4).fill('end:cancelled'),
    stopped: Array(4).fill('end:stopped'),
  };
  for (const [event, row] of Object.entries(table)) {
    statuses.forEach((status, i) => {
      const got = next({ status, expiresAt: null }, event as Event, now);
      const text = !got ? '-' : got.active ? got.status : `end:${got.reason}`;
      assert.equal(text, row[i], `${event} from ${status}`);
      // Time only runs when the contributor has something to do.
      if (got?.active) assert.deepEqual(got.expiresAt, got.status === 'correction' ? later(TIME_TO_CORRECT) : null);
    });
  }
});

test('U01 a reservation only expires once its time is over', () => {
  assert.equal(next({ status: 'reserved', expiresAt: later(1) }, 'expired', now), null);
  assert.deepEqual(next({ status: 'reserved', expiresAt: now }, 'expired', now), { active: false, reason: 'expired' });
  assert.equal(next({ status: 'review', expiresAt: null }, 'expired', now), null);
});

test('U03 codes', () => {
  for (let i = 0; i < 500; i++) assert.match(newCode(), /^CY-[2-9A-HJ-NP-Z]{8}$/);
  const code = 'CY-7K3M9QRT';
  assert.equal(readCode(`Une rue.\r\n\r\n${codeLine(code)}\r\n\r\nMerci`), code);
  assert.equal(readCode(`${codeLine(code)}\n${codeLine(code)}`), code);
  for (const wrong of [null, '', 'Commonyard: CY-7K3M9QR', `voir Commonyard: ${code}`, `${codeLine(code)}X`, 'Commonyard: CY-7K3M9QR0',
    `${codeLine(code)}\n${codeLine('CY-22222222')}`]) assert.equal(readCode(wrong), null, String(wrong));
});

test('U04 a pull request is only linked to the right reservation', () => {
  const expected = { code: 'CY-7K3M9QRT', repoId: 1, githubId: 42, active: true };
  const pull = { repoId: 1, base: 'main', authorId: 42, description: 'Commonyard: CY-7K3M9QRT' };
  assert.equal(belongsTo(pull, expected), true);
  assert.equal(belongsTo({ ...pull, authorId: 43 }, expected), false);
  assert.equal(belongsTo({ ...pull, repoId: 2 }, expected), false);
  assert.equal(belongsTo({ ...pull, base: 'autre' }, expected), false);
  assert.equal(belongsTo({ ...pull, description: 'Commonyard: CY-22222222' }, expected), false);
  assert.equal(belongsTo(pull, { ...expected, active: false }), false);
  assert.equal(belongsTo(pull, { ...expected, githubId: null }), false);
});

const work: Work = {
  project: 'Paris 3D', repository: 'Commonyard/paris-3d', code: 'CY-7K3M9QRT',
  task: { number: 12, title: 'Rue de l’Été', brief: 'Construis la rue.\n1 + 1 = 2 & <b>#50 %</b> 🏠' },
};

test('U05 the brief is exact, and the link carries it unchanged', () => {
  assert.equal(brief(work), `Projet : Paris 3D
Tâche 12 : Rue de l’Été

Construis la rue.
1 + 1 = 2 & <b>#50 %</b> 🏠

Suis les règles du fichier CLAUDE.md. Fais seulement cette tâche.
Quand c'est terminé, ouvre une pull request vers main et écris cette ligne, seule, dans sa description :
Commonyard: CY-7K3M9QRT
Si tu ne peux pas envoyer ton travail, explique-le à la personne et arrête-toi.`);
  const link = claudeLink(work);
  const url = new URL(link);
  assert.equal(url.origin + url.pathname, 'https://claude.ai/code');
  assert.equal(url.searchParams.get('prompt'), brief(work));
  assert.equal(url.searchParams.get('repositories'), 'Commonyard/paris-3d');
  assert.ok(!link.includes('+'));
  assert.equal(readCode(brief(work)), work.code);
});

test('U06 files that judge the work cannot be touched', () => {
  assert.deepEqual(protectedChanges([{ path: 'streets/rivoli.json' }, { path: 'docs/checks/note.md' }]), []);
  for (const path of ['.github/workflows/check.yml', 'checks/street.mjs', 'CLAUDE.md', 'Checks/street.mjs', '.claude/settings.json', 'checks']) {
    assert.deepEqual(protectedChanges([{ path }]), [path]);
  }
  assert.deepEqual(protectedChanges([{ path: 'a.mjs', previousPath: 'checks/a.mjs' }]), ['checks/a.mjs']);
  assert.deepEqual(protectedChanges([{ path: 'checks/a.mjs', previousPath: 'a.mjs' }]), ['checks/a.mjs']);
});

test('U07 only a success from GitHub Actions counts', () => {
  const run = (change: Partial<CheckRun> = {}): CheckRun =>
    ({ id: 1, name: 'check', appId: 15368, status: 'completed', conclusion: 'success', ...change });
  assert.deepEqual(verdict(['check'], [run()]), { state: 'passed' });
  assert.deepEqual(verdict(['check'], []), { state: 'waiting' });
  assert.deepEqual(verdict(['check'], [run({ status: 'in_progress', conclusion: null })]), { state: 'waiting' });
  assert.deepEqual(verdict(['check'], [run({ appId: 1 })]), { state: 'waiting' });
  for (const conclusion of ['failure', 'cancelled', 'skipped', 'neutral', 'timed_out']) {
    assert.deepEqual(verdict(['check'], [run({ conclusion })]), { state: 'failed', names: ['check'] });
  }
  // Run again: the latest result counts, whatever the order.
  assert.deepEqual(verdict(['check'], [run({ id: 2 }), run({ conclusion: 'failure' })]), { state: 'passed' });
  assert.deepEqual(verdict(['check', 'image'], [run()]), { state: 'waiting' });
  assert.throws(() => verdict([], [run()]));
});

test('U08 a list of tasks is read whole or refused', () => {
  const one = { number: 1, title: ' Rue de Rivoli ', brief: 'Construis-la.\r\nMerci' };
  assert.deepEqual(readTasks(JSON.stringify([one])), { ok: true, tasks: [{ number: 1, title: 'Rue de Rivoli', brief: 'Construis-la.\nMerci' }] });
  for (const wrong of ['', '{}', '[]', '[null]', JSON.stringify([one, one]), JSON.stringify([one, { ...one, number: 1.5 }]),
    JSON.stringify([{ ...one, title: '' }]), JSON.stringify([{ ...one, title: 'x'.repeat(121) }]), JSON.stringify([{ ...one, brief: 'x'.repeat(2001) }]),
    JSON.stringify(Array.from({ length: MAX_TASKS + 1 }, (_, i) => ({ ...one, number: i + 1 })))]) {
    assert.equal(readTasks(wrong).ok, false, wrong.slice(0, 60));
  }
  const answer = readTasks(JSON.stringify([one, { number: 2 }]));
  assert.ok(!answer.ok && answer.problems.every((p) => p.startsWith('Ligne 2')));
});

test('U09 rights of each role', () => {
  const contributor: Person = { id: 1, role: 'contributor', blocked: false };
  const owner: Person = { id: 2, role: 'owner', blocked: false };
  // visitor, contributor, blocked contributor, owner, blocked owner
  const table: Record<Action, string> = {
    see_projects: 'yyyyy',
    see_own_work: 'nyyyy', cancel_own_work: 'nyyyy', delete_own_account: 'nyyyy',
    reserve_task: 'nynyn', edit_own_account: 'nynyn',
    propose_project: 'nynyn',
    create_project: 'nnnyn', stop_project: 'nnnyn', import_tasks: 'nnnyn', judge_work: 'nnnyn', block_person: 'nnnyn',
  };
  const people = [null, contributor, { ...contributor, blocked: true }, owner, { ...owner, blocked: true }];
  for (const [action, row] of Object.entries(table)) {
    assert.equal(people.map((p) => (may(p, action as Action) ? 'y' : 'n')).join(''), row, action);
  }
});

test('the person in charge opens Claude with the right project and the right text', () => {
  const project = { name: 'Paris en 3D', repository: 'Commonyard/paris-3d' };
  const task = { title: 'Rue & « place »', brief: 'Une ligne.\n100 % + le reste' };
  const read = (link: string) => new URL(link).searchParams;
  assert.equal(read(splitLink(project, 16)).get('prompt'), splitPrompt(project, 16));
  assert.match(splitPrompt(project, 16), /"number": 17/);
  assert.equal(read(reviewLink(project, 8, task)).get('repositories'), project.repository);
  assert.equal(read(reviewLink(project, 8, task)).get('prompt'), reviewPrompt(project, 8, task));
  assert.ok(reviewPrompt(project, 8, task).includes(`#8`) && reviewPrompt(project, 8, task).includes(task.brief));
});

test('framing opens an ordinary conversation with the idea, whole', () => {
  const idea = { name: 'Carte & « café »', purpose: 'Trouver 100 % des cafés + les horaires #1' };
  const url = new URL(frameLink(idea));
  assert.equal(url.origin + url.pathname, 'https://claude.ai/new');
  assert.equal(url.searchParams.get('q'), framePrompt(idea));
  assert.ok(framePrompt(idea).includes(idea.name) && framePrompt(idea).includes(idea.purpose));
  // claude.ai cuts longer texts.
  assert.ok(framePrompt({ name: 'x'.repeat(80), purpose: 'x'.repeat(300) }).length < 8000);
});

test('U14 a presentation is cleaned, and refused when empty or too long', () => {
  assert.equal(readDoc('  Un texte.\r\nLa suite. '), 'Un texte.\nLa suite.');
  assert.equal(readDoc('```markdown\n# Titre\n\nTexte\n```'), '# Titre\n\nTexte');
  assert.equal(readDoc('Voici :\n```\nx\n```'), 'Voici :\n```\nx\n```');
  for (const wrong of ['', '  ', null, 12, 'x'.repeat(MAX_DOC + 1)]) assert.equal(readDoc(wrong), null);
});

test('U14 a presentation is drawn as simple pieces', () => {
  const doc = '# Paris en 3D\n\n## Le but\nUne ligne\nqui continue avec du **gras** et `code`.\n\n- un\n- deux\n  suite\n\n1. premier\n2) second\n\n---\n### Petit\n```js\n# pas un titre\n```\nFin [lien](https://a.example/x).';
  assert.deepEqual(blocks(doc, 'paris en 3d'), [
    { kind: 'title', level: 2, spans: [{ text: 'Le but' }] },
    { kind: 'text', spans: [{ text: 'Une ligne' }, { text: ' ' }, { text: 'qui continue avec du ' }, { text: 'gras', kind: 'bold' }, { text: ' et ' }, { text: 'code', kind: 'code' }, { text: '.' }] },
    { kind: 'list', ordered: false, items: [[{ text: 'un' }], [{ text: 'deux' }, { text: ' ' }, { text: 'suite' }]] },
    { kind: 'list', ordered: true, items: [[{ text: 'premier' }], [{ text: 'second' }]] },
    { kind: 'title', level: 3, spans: [{ text: 'Petit' }] },
    { kind: 'code', text: '# pas un titre' },
    { kind: 'text', spans: [{ text: 'Fin ' }, { text: 'lien', kind: 'link', url: 'https://a.example/x' }, { text: '.' }] },
  ]);
  // Only web addresses become links, and what we do not know stays text.
  for (const text of ['[x](javascript:alert(1))', '<script>alert(1)</script>', '**', '```']) {
    assert.ok(!JSON.stringify(blocks(text)).includes('"kind":"link"'), text);
  }
  assert.deepEqual(blocks('[x](javascript:alert(1))'), [{ kind: 'text', spans: [{ text: '[x](javascript:alert(1))' }] }]);
  const long = Date.now();
  for (const text of ['#'.repeat(MAX_DOC), '- '.repeat(6000), '* '.repeat(6000), '['.repeat(MAX_DOC), '**a'.repeat(4000), '```\n'.repeat(3000), '# a' + ' '.repeat(11000) + 'b', '# ' + 'a#'.repeat(5000) + 'b']) blocks(text);
  assert.ok(Date.now() - long < 1500, 'a strange text must not slow the site');
});
