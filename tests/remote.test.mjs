// Connecteur Supabase facultatif : lecture du catalogue public, délai, repli. Aucun appel réseau réel (fetch simulé).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../src/js/lib/config.js';
import { loadRemoteCatalog, publicUrl, remoteEnabled } from '../src/js/lib/remote.js';

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const realFetch = globalThis.fetch;
const reset = () => { store.clear(); Object.assign(CONFIG.supabase, { url: 'https://abc.supabase.co/', publishableKey: 'sb_publishable_test', bucket: 'product-images', timeoutMs: 80 }); };
test.afterEach(() => { globalThis.fetch = realFetch; });

const CATS = [{ id: 'c1', name: 'Consoles', slug: 'consoles' }, { id: 'c4', name: 'Appareils', slug: 'appareils' }];
const ROWS = [
  { id: 'uuid-1', slug: 'c-ps5-std', reference: 'C-PS5-STD', name: 'PlayStation 5 Standard', description: 'Console', category_id: 'c1', price: 450000, promotional_price: null, stock_quantity: 3, stock_alert_threshold: 3, condition: 'new', availability_enabled: true, featured: false, specifications: { generation: 'PS5', model: 'PS5 Standard' }, is_demo: true, product_images: [{ storage_path: 'c-ps5-std/b.webp', is_primary: false, display_order: 1 }, { storage_path: 'c-ps5-std/a image.webp', is_primary: true, display_order: 0 }] },
  { id: 'uuid-2', slug: 'a-lap', reference: 'A-LAP', name: 'Portable', description: '', category_id: 'c4', price: 180000, promotional_price: 150000, stock_quantity: 0, stock_alert_threshold: 3, condition: 'used', availability_enabled: true, featured: false, specifications: { brand: 'HP' }, is_demo: false, product_images: [] },
];
const ok = (data) => ({ ok: true, status: 200, json: async () => data });
const router = (calls) => async (url, init) => { calls.push({ url: String(url), init }); return String(url).includes('/categories') ? ok(CATS) : ok(ROWS); };

test('désactivé tant que l\'URL est vide : aucune requête', async () => {
  reset(); CONFIG.supabase.url = '';
  let n = 0; globalThis.fetch = async () => { n++; return ok([]); };
  assert.equal(remoteEnabled(), false);
  assert.equal(await loadRemoteCatalog(), null);
  assert.equal(n, 0);
});

test('lit categories et products avec la clé publiable dans « apikey » uniquement', async () => {
  reset(); const calls = []; globalThis.fetch = router(calls);
  const list = await loadRemoteCatalog();
  assert.equal(calls.length, 2);
  for (const c of calls) {
    assert.match(c.url, /^https:\/\/abc\.supabase\.co\/rest\/v1\/(categories|products)\?/); // pas de « // » en trop malgré le « / » final de l'URL
    assert.equal(c.init.headers.apikey, 'sb_publishable_test');
    assert.equal(c.init.headers.Authorization, undefined);
  }
  assert.ok(calls.some((c) => c.url.includes('product_images(storage_path,is_primary,display_order)')));
  assert.equal(list.length, 2);
});

test('transforme les lignes SQL en produits du site (id = slug, prix, stock, image principale, démo)', async () => {
  reset(); globalThis.fetch = router([]);
  const [ps5, lap] = await loadRemoteCatalog();
  assert.equal(ps5.id, 'c-ps5-std'); assert.equal(ps5.type, 'console'); assert.equal(ps5.condition, 'Neuf'); assert.equal(ps5.price, 450000);
  assert.equal(ps5.demo, true); assert.equal(ps5.stock, 3);
  assert.equal(ps5.image, 'https://abc.supabase.co/storage/v1/object/public/product-images/c-ps5-std/a%20image.webp'); // image principale d'abord, chemin encodé
  assert.equal(lap.type, 'appareil'); assert.equal(lap.condition, 'Occasion'); assert.equal(lap.price, 150000); assert.equal(lap.oldPrice, 180000);
  assert.equal(lap.stock, 0); assert.equal(lap.status, 'out'); assert.equal(lap.demo, false); assert.equal(lap.image, null);
});

test('table encore vide : null (le site garde son catalogue local)', async () => {
  reset(); globalThis.fetch = async (u) => ok(String(u).includes('/categories') ? CATS : []);
  assert.equal(await loadRemoteCatalog(), null);
});

test('erreur HTTP : null, sans lever d\'exception', async () => {
  reset(); globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(await loadRemoteCatalog(), null); } finally { console.warn = warn; }
});

test('délai dépassé : abandon rapide (le site ne reste pas bloqué)', async () => {
  reset(); const t0 = Date.now();
  globalThis.fetch = (u, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(await loadRemoteCatalog(), null); } finally { console.warn = warn; }
  assert.ok(Date.now() - t0 < 1000);
});

test('hors ligne après un succès : dernier catalogue mémorisé', async () => {
  reset(); globalThis.fetch = router([]);
  const first = await loadRemoteCatalog();
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  const warn = console.warn; console.warn = () => {};
  try { const again = await loadRemoteCatalog(); assert.deepEqual(again, first); } finally { console.warn = warn; }
});

test('publicUrl encode chaque segment du chemin', () => {
  reset();
  assert.equal(publicUrl('a b/é.webp'), 'https://abc.supabase.co/storage/v1/object/public/product-images/a%20b/%C3%A9.webp');
});
