// sw.js check: the network answers first, and the cached copy when the network fails or the server does.
// Node built-ins only.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');

async function get(network, cached) {
  const store = new Map(cached ? [['https://x/poise/', cached]] : []), heard = {};
  const cache = { put: async (k, v) => { store.set(k, v); }, match: async k => store.get(k) };
  const ctx = { URL, Promise, setTimeout: (f, _, v) => setTimeout(f, 20, v), location: { origin: 'https://x' },
    caches: { open: async () => cache }, fetch: network, self: { addEventListener: (t, f) => { heard[t] = f; } } };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  let answer;
  heard.fetch({ request: { method: 'GET', url: 'https://x/poise/?ref=share' }, respondWith: r => { answer = r; } });
  return { res: await answer, store };
}
const res = (status, body) => ({ status, ok: status < 300, body, clone() { return this; } });
const old = res(200, 'old');

let r = await get(async () => res(200, 'new'), old);
assert.equal(r.res.body, 'new');
assert.equal(r.store.get('https://x/poise/').body, 'new', 'the cached copy is replaced');
r = await get(async () => { throw new Error('offline'); }, old);
assert.equal(r.res.body, 'old', 'offline uses the cached copy');
r = await get(() => new Promise(() => {}), old);
assert.equal(r.res.body, 'old', 'a stalled network uses the cached copy');
r = await get(async () => res(502, 'bad gateway'), old);
assert.equal(r.res.body, 'old', 'a server error uses the cached copy');
assert.equal(r.store.get('https://x/poise/').body, 'old', 'and does not replace it');
r = await get(async () => res(502, 'bad gateway'), null);
assert.equal(r.res.status, 502, 'with no cached copy the error shows');
r = await get(async () => res(404, 'gone'), old);
assert.equal(r.res.status, 404, 'a missing page is not hidden');
console.log('sw.js: ok');
