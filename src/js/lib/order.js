// Commande par e-mail : validation, charge utile envoyée au serveur, contrôle côté serveur et rédaction de l'e-mail.
// Fonctions pures, partagées entre le navigateur (formulaire) et la fonction serveur (api/order.js) : mêmes règles des deux côtés.
import { CONFIG } from './config.js';
import { validatePhone } from './validation.js';

export const ORDER_LIMITS = { name: [2, 80], address: [5, 240], maxItems: 30, maxQty: 99, maxUnit: 100000000, text: 120 };

const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const int = (n) => Math.max(0, Math.trunc(Number(n)) || 0);
const fcfa = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/[  ]/g, ' ') + ' FCFA';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Contrôle des coordonnées du client (formulaire). Retourne { champ: message } ; objet vide = valide.
export function validateCustomer(c = {}) {
  const e = {}, [nMin, nMax] = ORDER_LIMITS.name, [aMin, aMax] = ORDER_LIMITS.address;
  const name = clean(c.name, 200), address = clean(c.address, 500);
  if (!name) e.name = 'Indiquez votre nom complet.'; else if (name.length < nMin) e.name = 'Le nom est trop court.'; else if (name.length > nMax) e.name = `Le nom est trop long (${nMax} caractères maximum).`;
  if (!clean(c.phone, 40)) e.phone = 'Indiquez votre numéro de téléphone.'; else if (!validatePhone(c.phone)) e.phone = 'Numéro invalide (ex. 6XX XX XX XX ou +237…).';
  if (!address) e.address = 'Indiquez votre adresse ou votre lieu de livraison.'; else if (address.length < aMin) e.address = 'Précisez davantage l\'adresse ou le lieu de livraison.'; else if (address.length > aMax) e.address = `L'adresse est trop longue (${aMax} caractères maximum).`;
  return e;
}

// Charge utile envoyée à /api/order à partir du résumé du panier (cart.resolve) et des coordonnées saisies.
export function buildOrderPayload(summary, customer) {
  return {
    customer: { name: clean(customer.name, 80), phone: clean(customer.phone, 40), address: clean(customer.address, 240) },
    items: summary.lines.map((l) => ({ ref: String(l.product?.reference || l.id), name: l.name, category: l.category || '', qty: l.qty, unit: l.unit })),
    website: '', // piège à robots : toujours vide pour un vrai visiteur
  };
}

// Contrôle côté serveur : ne fait confiance à rien. Retourne { order } ou { errors }.
export function sanitizeOrder(raw) {
  if (!raw || typeof raw !== 'object') return { errors: { _: 'Requête invalide.' } };
  if (raw.website) return { errors: { _: 'Requête refusée.' } };
  const c = raw.customer || {}, errors = validateCustomer(c);
  const items = Array.isArray(raw.items) ? raw.items : [];
  if (!items.length) errors.items = 'La commande ne contient aucun produit.';
  else if (items.length > ORDER_LIMITS.maxItems) errors.items = `Trop de lignes (${ORDER_LIMITS.maxItems} maximum).`;
  const lines = [];
  for (const it of items.slice(0, ORDER_LIMITS.maxItems)) {
    const qty = int(it?.qty), unit = int(it?.unit), name = clean(it?.name, ORDER_LIMITS.text);
    if (!name || qty < 1 || qty > ORDER_LIMITS.maxQty || unit > ORDER_LIMITS.maxUnit) { errors.items = 'Une ligne de la commande est invalide.'; break; }
    lines.push({ ref: clean(it.ref, 60), name, category: clean(it.category, 40), qty, unit, subtotal: qty * unit });
  }
  if (Object.keys(errors).length) return { errors };
  const subtotal = lines.reduce((n, l) => n + l.subtotal, 0), delivery = CONFIG.deliveryFee == null ? null : int(CONFIG.deliveryFee);
  return { order: { customer: { name: clean(c.name, 80), phone: clean(c.phone, 40), address: clean(c.address, 240) }, lines, count: lines.reduce((n, l) => n + l.qty, 0), subtotal, delivery, total: subtotal + (delivery ?? 0) } };
}

// E-mail reçu par PIXEL PLAY : sujet, texte brut et HTML (toutes les valeurs saisies sont échappées).
export function formatOrderEmail(order, reference, date = new Date()) {
  const { customer: c, lines } = order, when = date.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const delivery = order.delivery == null ? 'À confirmer' : fcfa(order.delivery);
  const subject = `Nouvelle commande ${reference} : ${order.count} article${order.count > 1 ? 's' : ''}, ${fcfa(order.total)} (${c.name})`.slice(0, 200);
  const text = ['NOUVELLE COMMANDE PIXEL PLAY', `Référence : ${reference}`, `Reçue le : ${when}`, '', 'CLIENT', `- Nom : ${c.name}`, `- Téléphone : ${c.phone}`, `- Adresse ou lieu de livraison : ${c.address}`, '', 'PRODUITS',
    ...lines.map((l, i) => `${i + 1}. ${l.name}${l.category ? ` (${l.category})` : ''}\n   Référence : ${l.ref || '-'}\n   Quantité : ${l.qty} × ${fcfa(l.unit)} = ${fcfa(l.subtotal)}`), '',
    'TOTAUX', `- Nombre d'articles : ${order.count}`, `- Sous-total : ${fcfa(order.subtotal)}`, `- Livraison : ${delivery}`, `- TOTAL : ${fcfa(order.total)}`, '',
    'Prix et noms transmis par le navigateur du client : à vérifier avant de confirmer. Le stock n\'est pas réservé tant que la commande n\'est pas confirmée avec le client.'].join('\n');
  const row = (l) => `<tr><td style="padding:8px;border-bottom:1px solid #E4E2EA">${esc(l.name)}${l.category ? `<br><span style="color:#666473;font-size:12px">${esc(l.category)} · réf. ${esc(l.ref || '-')}</span>` : ''}</td><td style="padding:8px;border-bottom:1px solid #E4E2EA;text-align:center">${l.qty}</td><td style="padding:8px;border-bottom:1px solid #E4E2EA;text-align:right;white-space:nowrap">${esc(fcfa(l.unit))}</td><td style="padding:8px;border-bottom:1px solid #E4E2EA;text-align:right;white-space:nowrap">${esc(fcfa(l.subtotal))}</td></tr>`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#26242E;max-width:640px"><h1 style="font-size:20px;margin:0 0 4px">Nouvelle commande PIXEL PLAY</h1><p style="margin:0 0 16px;color:#666473">Référence ${esc(reference)} · ${esc(when)}</p>
<h2 style="font-size:15px;margin:16px 0 6px">Client</h2><p style="margin:0;line-height:1.6"><b>${esc(c.name)}</b><br>Téléphone : ${esc(c.phone)}<br>Adresse ou lieu de livraison : ${esc(c.address)}</p>
<h2 style="font-size:15px;margin:20px 0 6px">Produits</h2><table style="border-collapse:collapse;width:100%;font-size:14px"><thead><tr style="background:#F6F6F8;text-align:left"><th style="padding:8px">Produit</th><th style="padding:8px;text-align:center">Qté</th><th style="padding:8px;text-align:right">Prix unitaire</th><th style="padding:8px;text-align:right">Sous-total</th></tr></thead><tbody>${lines.map(row).join('')}</tbody></table>
<p style="text-align:right;line-height:1.7;margin:12px 0">Sous-total : ${esc(fcfa(order.subtotal))}<br>Livraison : ${esc(delivery)}<br><b style="font-size:16px">Total : ${esc(fcfa(order.total))}</b></p>
<p style="font-size:12px;color:#666473">Prix et noms transmis par le navigateur du client : à vérifier avant de confirmer. Le stock n'est pas réservé tant que la commande n'est pas confirmée avec le client.</p></div>`;
  return { subject, text, html };
}

export const newReference = (date = new Date(), rnd = Math.random) => {
  const d = date.toISOString().slice(2, 10).replace(/-/g, ''), r = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(rnd() * 32)]).join('');
  return `PP-${d}-${r}`;
};
