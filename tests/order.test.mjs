import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRODUCTS } from '../src/js/lib/data.js';
import { addItem, resolve } from '../src/js/lib/cart.js';
import { buildOrderPayload, formatOrderEmail, newReference, sanitizeOrder, validateCustomer } from '../src/js/lib/order.js';
import { handleOrder } from '../server/order-handler.js';
import { filterProducts } from '../src/js/lib/filters.js';

const P = (id) => PRODUCTS.find((p) => p.id === id);
const summary = () => resolve(addItem(addItem([], P('c-ps4-slim'), 2).items, P('g-gt7'), 1).items, PRODUCTS);
const customer = { name: 'Marie Ngono', phone: '691 23 45 67', address: 'Bonamoussadi, face Petit Terrain' };
const base = { method: 'POST', headers: { host: 'pixelplay.cm', origin: 'https://pixelplay.cm' }, ip: '1.1.1.1' };
const env = { RESEND_API_KEY: 'test-key' };
const okFetch = (calls) => async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200 }; };

test('formulaire : champs obligatoires et téléphone', () => {
  assert.deepEqual(Object.keys(validateCustomer({})).sort(), ['address', 'name', 'phone']);
  assert.deepEqual(validateCustomer(customer), {});
  assert.ok(validateCustomer({ ...customer, phone: '12ab' }).phone);
  assert.ok(validateCustomer({ ...customer, address: 'a' }).address);
});
test('charge utile : produits, quantités, prix unitaires, piège vide', () => {
  const b = buildOrderPayload(summary(), customer);
  assert.equal(b.items.length, 2); assert.equal(b.items[0].qty, 2); assert.equal(b.items[0].unit, 120000); assert.equal(b.website, '');
});
test('serveur : sanitizeOrder recalcule les totaux et rejette les lignes invalides', () => {
  const r = sanitizeOrder(buildOrderPayload(summary(), customer));
  assert.equal(r.order.count, 3); assert.equal(r.order.subtotal, 2 * 120000 + 12000);
  const bad = buildOrderPayload(summary(), customer); bad.items[0].qty = 0;
  assert.ok(sanitizeOrder(bad).errors.items);
  assert.ok(sanitizeOrder({ ...buildOrderPayload(summary(), customer), items: [] }).errors.items);
  assert.ok(sanitizeOrder({ ...buildOrderPayload(summary(), customer), website: 'http://spam' }).errors);
});
test('e-mail : récapitulatif complet, valeurs échappées en HTML', () => {
  const r = sanitizeOrder(buildOrderPayload(summary(), { ...customer, name: 'Marie <b>X</b>' }));
  const m = formatOrderEmail(r.order, 'PP-TEST');
  for (const s of ['Marie', '691 23 45 67', 'Bonamoussadi', 'PlayStation 4 Slim 500 Go', '2 × 120 000 FCFA', 'TOTAL : 252 000 FCFA']) assert.ok(m.text.includes(s), s);
  assert.ok(m.subject.includes('PP-TEST') && m.html.includes('&lt;b&gt;X') && !m.html.includes('<b>X</b>'));
});
test('référence de commande : format PP-AAMMJJ-XXXX', () => assert.match(newReference(), /^PP-\d{6}-[A-Z2-9]{4}$/));

test('API : envoi réel via Resend avec la clé de l\'environnement, destinataire configuré côté serveur', async () => {
  const calls = [];
  const r = await handleOrder({ ...base, body: buildOrderPayload(summary(), customer) }, { env: { ...env, ORDER_TO_EMAIL: 'boutique@exemple.cm' }, fetch: okFetch(calls) });
  assert.equal(r.status, 200); assert.equal(r.json.ok, true); assert.match(r.json.reference, /^PP-/);
  assert.equal(calls.length, 1); assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key');
  const sent = JSON.parse(calls[0].init.body); assert.deepEqual(sent.to, ['boutique@exemple.cm']); assert.ok(sent.text.includes('Marie Ngono'));
});
test('API : le destinataire par défaut est l\'e-mail officiel du projet', async () => {
  const calls = []; await handleOrder({ ...base, ip: '2.2.2.2', body: buildOrderPayload(summary(), customer) }, { env, fetch: okFetch(calls) });
  assert.deepEqual(JSON.parse(calls[0].init.body).to, ['jeysonudalric150@gmail.com']);
});
test('API : jamais de succès simulé (service non configuré, refus du fournisseur, réseau)', async () => {
  const body = buildOrderPayload(summary(), customer);
  assert.deepEqual((await handleOrder({ ...base, ip: '3.3.3.3', body }, { env: {}, fetch: okFetch([]) })).json, { ok: false, error: 'not_configured' });
  const refused = await handleOrder({ ...base, ip: '4.4.4.4', body }, { env, fetch: async () => ({ ok: false, status: 422 }) });
  assert.equal(refused.status, 502); assert.equal(refused.json.ok, false);
  const down = await handleOrder({ ...base, ip: '5.5.5.5', body }, { env, fetch: async () => { throw new Error('réseau'); } });
  assert.equal(down.status, 502); assert.equal(down.json.ok, false);
});
test('API : méthode, origine, JSON et champs contrôlés ; limite par adresse IP', async () => {
  const body = buildOrderPayload(summary(), customer), d = { env, fetch: okFetch([]) };
  assert.equal((await handleOrder({ ...base, method: 'GET', body }, d)).status, 405);
  assert.equal((await handleOrder({ ...base, headers: { host: 'pixelplay.cm', origin: 'https://autre-site.com' }, body }, d)).status, 403);
  assert.equal((await handleOrder({ ...base, body: '{pas du json' }, d)).status, 400);
  const inv = await handleOrder({ ...base, body: { ...body, customer: { name: '', phone: 'x', address: '' } } }, d);
  assert.equal(inv.status, 400); assert.ok(inv.json.fields.name && inv.json.fields.phone && inv.json.fields.address);
  const last = []; for (let i = 0; i < 7; i++) last.push((await handleOrder({ ...base, ip: '9.9.9.9', body }, d)).status);
  assert.deepEqual(last, [200, 200, 200, 200, 200, 429, 429]);
});

test('recherche : plusieurs mots, catégories, accents ; aucun résultat renvoie une liste vide', () => {
  const names = (q) => filterProducts(PRODUCTS, { q }).map((p) => p.name);
  assert.ok(names('ps5').length >= 3 && names('PLAYSTATION 5')[0].startsWith('PlayStation 5'));
  assert.ok(names('téléphone').every((n) => /smartphone|iphone/i.test(n)) && names('telephone').length === names('téléphone').length);
  assert.ok(names('ordinateur').every((n) => /portable|bureau/i.test(n)));
  assert.deepEqual(names('zzzz'), []);
  assert.equal(filterProducts(PRODUCTS, { q: 'samsung 128' }).length, 1);
  assert.ok(filterProducts(PRODUCTS, { q: 'ps5', cat: 'console' }).every((p) => p.type === 'console'));
});
