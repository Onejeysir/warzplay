import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRODUCTS } from '../src/js/lib/data.js';
import { addItem, orderMessage, resolve } from '../src/js/lib/cart.js';
import { mapUrl } from '../src/js/lib/messages.js';
import { waUrl } from '../src/js/lib/whatsapp.js';

const P = (id) => PRODUCTS.find((p) => p.id === id);
const summary = () => resolve(addItem(addItem([], P('c-ps5-std'), 2).items, P('g-gow'), 1).items, PRODUCTS);

test('message de commande : produits, quantités, prix et références du panier', () => {
  const m = orderMessage(summary());
  for (const s of ['PlayStation 5 Standard', 'God of War Ragnarök', 'Quantité : 2', '900 000 FCFA']) assert.ok(m.includes(s), s);
});
test('URL WhatsApp : numéro international, texte encodé, rien de fictif', () => {
  const m = orderMessage(summary()), u = waUrl(m);
  assert.ok(u.startsWith('https://wa.me/237697692598?text=') && !/[ \n"]/.test(u));
  assert.equal(decodeURIComponent(u.split('?text=')[1]), m);
});
test('lien cartographique : recherche de l\'adresse, sans coordonnées inventées', () => {
  assert.ok(mapUrl().startsWith('https://www.google.com/maps/search/?api=1&query=') && mapUrl().includes('Bonamoussadi'));
});
