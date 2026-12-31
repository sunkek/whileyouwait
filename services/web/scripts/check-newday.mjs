// newday.js check: a game left open past midnight offers the new daily and never reloads by itself, and a page with
// no game on it reloads. Also: every game loads the script. Node built-ins only.
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../public/shared/newday.js', import.meta.url), 'utf8');

// A page opened at `opened`; at(time, event) moves the clock and fires the event.
function page(opened, isGame) {
  let now = new Date(opened);
  const heard = {}, added = [];
  const on = (type, fn) => { (heard[type] ??= []).push(fn); };
  const el = tag => ({ tag, children: [], setAttribute() {}, append(...c) { this.children.push(...c); } });
  const p = { reloads: 0, added, at(time, type) { now = new Date(time); (heard[type] || []).forEach(f => f({})); } };
  const ctx = {
    Date: class extends Date { constructor(...a) { if (a.length) super(...a); else super(now); } },
    String, addEventListener: on, location: { reload() { p.reloads++; } },
    document: { visibilityState: 'visible', addEventListener: on, createElement: el,
      currentScript: { dataset: isGame ? { game: 'x' } : {} }, body: { append: e => added.push(e) } },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return p;
}

let p = page('2026-12-30T23:50:00', true);
p.at('2026-12-30T23:59:00', 'visibilitychange');
assert.equal(p.added.length, 0, 'nothing changes on the same day');
p.at('2026-12-31T08:00:00', 'visibilitychange');
assert.equal(p.added.length, 1, 'the new daily is offered');
assert.equal(p.reloads, 0, 'a board in progress is not thrown away');
p.at('2026-12-31T08:01:00', 'focus');
p.at('2027-01-01T08:01:00', 'pageshow');
assert.equal(p.added.length, 1, 'offered once');
p.added[0].children.find(c => c.tag === 'button').onclick();
assert.equal(p.reloads, 1, 'the button loads it');

p = page('2026-12-31T01:00:00', true);
p.at('2026-12-30T22:00:00', 'focus');
assert.equal(p.added.length, 0, 'flying west does not bring a new daily');

p = page('2026-12-30T23:50:00', false);
p.at('2026-12-31T08:00:00', 'pageshow');
assert.equal(p.reloads, 1, 'the catalog refreshes');
assert.equal(p.added.length, 0);

for (const { name } of readdirSync(new URL('../../', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== 'web')) {
  const head = readFileSync(new URL(`../../${name}/head.html`, import.meta.url), 'utf8');
  assert.ok(head.includes(`src="/shared/newday.js" data-game="${name}"`), `${name}/head.html doesn't load newday.js`);
}
console.log('newday.js: ok');
