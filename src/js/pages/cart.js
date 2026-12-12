import { CONFIG } from '../lib/config.js';
import { categoryLabel, orderMessage, resolve } from '../lib/cart.js';
import { buildOrderPayload, validateCustomer } from '../lib/order.js';
import { formatPrice, waUrl } from '../lib/whatsapp.js';
import { $, html, mount, raw } from '../ui/html.js';
import { tile } from '../ui/art.js';
import { productUrl } from '../ui/card.js';
import { icon } from '../ui/icons.js';
import { cart } from '../ui/cart-store.js';
import { onCatalog, state } from '../ui/state.js';

const ISSUE = {
  missing: () => "Ce produit n'est plus au catalogue : supprimez-le pour commander.",
  unavailable: () => 'Ce produit est actuellement indisponible : supprimez-le pour commander.',
  qty: (l) => `Seulement ${l.max} en stock : réduisez la quantité.`,
  price: (l) => `Le prix a changé : ${formatPrice(l.oldPrice)} → ${formatPrice(l.unit)}.`,
};

// ---- Commande par e-mail : formulaire dans une fenêtre modale, envoi réel par la fonction serveur (CONFIG.orderApi).
// Aucune confirmation n'est affichée tant que le serveur n'a pas répondu « envoyé » : en cas d'échec, la commande n'est PAS transmise et le message le dit.
const FAIL = {
  not_configured: "Le service d'envoi des commandes par e-mail n'est pas encore configuré sur ce site. Votre commande n'a pas été envoyée.",
  rate_limited: "Trop de commandes envoyées en peu de temps. Patientez quelques minutes puis réessayez. Votre commande n'a pas été envoyée.",
  send_failed: "Le service d'e-mail n'a pas pu envoyer la commande. Vos informations sont conservées : réessayez dans un instant. Votre commande n'a pas été envoyée.",
  network: "Connexion impossible avec le serveur. Vérifiez votre connexion puis réessayez. Votre commande n'a pas été envoyée.",
  unavailable: "L'envoi par e-mail n'est pas disponible depuis cette page (le serveur d'envoi n'est pas joignable). Votre commande n'a pas été envoyée.",
};
const MAIL_FIELDS = [['name', 'Nom complet', { type: 'text', auto: 'name', max: 80 }], ['phone', 'Numéro de téléphone', { type: 'tel', auto: 'tel', ph: '6XX XX XX XX ou +237…', mode: 'tel' }], ['address', 'Adresse ou lieu de livraison', { area: true, auto: 'street-address', max: 240, ph: 'Quartier, repère, ville…' }]];

function openMailOrder(summary, trigger) {
  const dlg = document.getElementById('mail-dlg') || Object.assign(document.createElement('dialog'), { id: 'mail-dlg', className: 'w-[min(92vw,520px)] border-t-[6px] border-violet' });
  if (!dlg.isConnected) { dlg.setAttribute('aria-labelledby', 'mail-title'); document.body.append(dlg); }
  let vals = { name: '', phone: '', address: '' }, sending = false;
  const recap = html`<section aria-labelledby="mail-recap" class="border border-line bg-mist p-4"><h3 id="mail-recap" class="text-sm font-bold">Récapitulatif de la commande</h3>
    <ul class="mt-2 divide-y divide-line text-sm">${summary.lines.map((l) => html`<li class="flex justify-between gap-4 py-2"><span class="min-w-0">${l.name}<span class="block text-mute">${l.qty} × ${formatPrice(l.unit)}</span></span><span class="font-semibold tabular-nums">${formatPrice(l.subtotal)}</span></li>`)}</ul>
    <p class="mt-2 flex justify-between border-t border-line pt-2 font-bold"><span>Total${summary.delivery == null ? ' (livraison à confirmer)' : ''}</span><span class="tabular-nums">${formatPrice(summary.total)}</span></p></section>`;
  const head = html`<div class="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6"><h2 id="mail-title" class="!text-3xl" tabindex="-1">Commander par e-mail</h2><button type="button" class="iconbtn -mr-2 flex-none" data-close aria-label="Fermer la fenêtre">${icon('close')}</button></div>`;
  const field = ([n, label, o]) => html`<div><label class="label" for="m_${n}">${label} <span class="text-bad" aria-hidden="true">*</span><span class="sr"> (obligatoire)</span></label>
    ${o.area ? html`<textarea class="field" id="m_${n}" name="${n}" rows="2" maxlength="${o.max}" autocomplete="${o.auto}" placeholder="${o.ph || ''}" aria-describedby="me_${n}">${vals[n]}</textarea>`
      : html`<input class="field" id="m_${n}" name="${n}" type="${o.type}" value="${vals[n]}" ${o.max ? raw(`maxlength="${o.max}"`) : ''} autocomplete="${o.auto}" ${o.mode ? raw(`inputmode="${o.mode}"`) : ''} placeholder="${o.ph || ''}" aria-describedby="me_${n}">`}
    <p class="err" id="me_${n}" role="alert"></p></div>`;
  const form = () => html`${head}<form id="mail-form" novalidate class="grid gap-5 px-5 py-5 sm:px-6" autocomplete="on">
    <input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="sr" value="">
    <p class="hint">Tous les champs sont obligatoires. Vos informations servent uniquement à traiter votre commande.</p>
    ${MAIL_FIELDS.map(field)}${recap}
    <p id="mail-error" role="alert" class="notice error" hidden></p>
    <div class="flex flex-wrap gap-3"><button type="submit" class="btn" id="mail-send">${icon('mail')}<span>Envoyer la commande</span></button><button type="button" class="btn btn-ghost" data-close>Annuler</button></div></form>`;
  const done = (ref, phone, lines) => html`${head}<div class="grid gap-4 px-5 py-6 sm:px-6" role="status">
    <p class="flex items-center gap-2 text-lg font-bold text-ok">${icon('check')}Commande transmise à PIXEL PLAY</p>
    <p>Référence : <strong class="tabular-nums">${ref}</strong></p>
    <p class="text-mute">Votre commande a bien été envoyée par e-mail. PIXEL PLAY l'étudie et vous contacte au <strong class="text-ink">${phone}</strong> pour confirmer la disponibilité, le montant et la livraison. <strong>Elle n'est pas encore validée</strong> et le stock n'est pas réservé avant cette confirmation. Gardez cette référence.</p>
    ${recap}<div class="flex flex-wrap gap-3"><button type="button" class="btn" data-close>Fermer</button><a class="btn btn-ghost" href="index.html">Continuer mes achats</a></div></div>`;
  const show = (tpl) => { mount(dlg, tpl); };
  const err = (k, m) => { const p = dlg.querySelector(`#me_${k}`), i = dlg.querySelector(`#m_${k}`); if (p) p.textContent = m || ''; if (i) m ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); };
  const banner = (m) => { const b = dlg.querySelector('#mail-error'); b.hidden = !m; b.textContent = m || ''; if (m) b.scrollIntoView({ block: 'nearest' }); };
  const read = () => Object.fromEntries(MAIL_FIELDS.map(([n]) => [n, (dlg.querySelector(`#m_${n}`)?.value || '').trim()]));

  dlg.onclick = (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); };
  dlg.onclose = () => { dlg.onclick = dlg.onsubmit = dlg.oninput = null; dlg.replaceChildren(); if (trigger?.isConnected) trigger.focus(); };
  dlg.oninput = (e) => { if (e.target.name && e.target.name !== 'website') { err(e.target.name, ''); banner(''); } };
  dlg.onsubmit = async (e) => {
    e.preventDefault(); if (sending) return;
    vals = read(); const er = validateCustomer(vals);
    MAIL_FIELDS.forEach(([n]) => err(n, er[n])); banner('');
    const first = MAIL_FIELDS.find(([n]) => er[n]); if (first) { dlg.querySelector(`#m_${first[0]}`).focus(); return; }
    if (dlg.querySelector('[name=website]').value) return; // piège anti-robot
    sending = true; const btn = dlg.querySelector('#mail-send'); btn.disabled = true; btn.querySelector('span').textContent = 'Envoi en cours…';
    const stop = () => { sending = false; btn.disabled = false; btn.querySelector('span').textContent = 'Envoyer la commande'; };
    try {
      const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(CONFIG.orderApi, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildOrderPayload(summary, vals)), signal: ctrl.signal });
      clearTimeout(t);
      let data = null; try { data = await res.json(); } catch { /* réponse non JSON : hébergement sans fonction serveur */ }
      if (res.ok && data?.ok && data.reference) { show(done(data.reference, vals.phone)); cart.clear(); dlg.querySelector('#mail-title').focus(); return; }
      stop();
      if (data?.error === 'invalid' && data.fields) { MAIL_FIELDS.forEach(([n]) => err(n, data.fields[n])); banner(data.fields.items || data.fields._ || (Object.keys(data.fields).some((k) => MAIL_FIELDS.some(([n]) => n === k)) ? '' : FAIL.send_failed)); dlg.querySelector('[aria-invalid]')?.focus(); }
      else banner(FAIL[data?.error] || FAIL.unavailable);
    } catch { stop(); banner(FAIL.network); }
  };
  show(form()); dlg.showModal(); dlg.querySelector('#m_name').focus();
}

export function initCart() {
  const root = $('#app'); if (!root) return;

  function render() {
    if (!state.ready) { mount(root, html`<p role="status" class="py-10 text-mute">Chargement…</p>`); return; }
    const focus = document.activeElement?.dataset?.action ? { a: document.activeElement.dataset.action, id: document.activeElement.dataset.id } : null;
    const s = resolve(cart.items, state.products);
    if (!s.lines.length) {
      mount(root, html`<div class="border border-dashed border-edge bg-mist px-6 py-14 text-center"><p class="font-display text-3xl font-extrabold italic uppercase">Votre panier est vide</p><p class="mt-2 text-mute">Ajoutez des consoles, des appareils ou des jeux, puis envoyez votre commande par WhatsApp ou par e-mail.</p><p class="mt-6 flex flex-wrap justify-center gap-3"><a class="btn" href="index.html?cat=console#catalogue">Voir les consoles</a><a class="btn btn-ghost" href="jeux.html">Voir les jeux</a></p></div>`);
      return;
    }
    mount(root, html`
      ${s.priceChanged ? html`<div class="notice warn mb-6" role="alert">Des prix ont changé depuis l'ajout au panier. Vérifiez-les avant de commander. <button type="button" class="linkbtn ml-1" data-action="ack">Accepter les nouveaux prix</button></div>` : ''}
      <div class="grid items-start gap-8 lg:grid-cols-[1fr_380px] lg:gap-12">
        <ul class="divide-y divide-line border-y border-line">
          ${s.lines.map((l) => html`
          <li class="grid grid-cols-[96px_1fr] gap-4 py-5 sm:grid-cols-[140px_1fr] sm:gap-6">
            <a href="${l.product ? productUrl(l.product) : '#'}" tabindex="-1" aria-hidden="true" class="block self-start">${l.product ? tile(l.product, '!aspect-square sm:!aspect-[4/3]') : ''}</a>
            <div class="min-w-0">
              <p class="tag">${l.product ? categoryLabel(l.product) + (l.product.type !== 'console' ? ' · ' + l.product.platform : l.product.variant ? ' · ' + l.product.variant : '') : 'Produit'}</p>
              <h2 class="!font-sans !text-base !font-semibold !not-italic !normal-case !leading-snug !tracking-normal">${l.name}</h2>
              <p class="text-sm text-mute">${formatPrice(l.unit)} l'unité</p>
              ${l.issues.map((k) => html`<p class="notice error mt-2" role="alert">${ISSUE[k](l)}</p>`)}
              <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div class="qty" role="group" aria-label="Quantité de ${l.name}">
                  <button type="button" data-action="dec" data-id="${l.id}" aria-label="Diminuer la quantité">−</button><output>${l.qty}</output>
                  <button type="button" data-action="inc" data-id="${l.id}" aria-label="Augmenter la quantité" ${l.qty >= l.max ? 'disabled' : ''}>+</button>
                </div>
                <button type="button" class="linkbtn danger" data-action="del" data-id="${l.id}">Supprimer</button>
                <p class="price ml-auto text-lg">${formatPrice(l.subtotal)}</p>
              </div>
            </div>
          </li>`)}
        </ul>
        <aside class="border border-line bg-mist p-5 sm:p-6 lg:sticky lg:top-28" aria-label="Récapitulatif">
          <h2 class="!text-3xl">Récapitulatif</h2>
          <dl class="mt-4 grid grid-cols-[1fr_auto] gap-y-2 text-[0.9375rem]">
            <dt class="text-mute">Articles</dt><dd class="text-right font-semibold tabular-nums">${s.count}</dd>
            <dt class="text-mute">Sous-total</dt><dd class="text-right font-semibold tabular-nums">${formatPrice(s.subtotal)}</dd>
            <dt class="text-mute">Livraison</dt><dd class="text-right font-semibold">${s.delivery == null ? 'À confirmer' : formatPrice(s.delivery)}</dd>
            <dt class="border-t border-line pt-3 text-lg font-bold">Total</dt><dd class="border-t border-line pt-3 text-right text-lg font-bold tabular-nums">${formatPrice(s.total)}</dd>
          </dl>
          <div class="mt-5 grid gap-3">
            ${s.canOrder
              ? html`<a class="btn btn-wa w-full" href="${waUrl(orderMessage(s))}" target="_blank" rel="noopener noreferrer">${icon('wa')}<span>Passer ma commande sur WhatsApp</span></a>
                <button type="button" class="btn btn-ghost w-full" data-action="mail">${icon('mail')}<span>Commander par e-mail</span></button>`
              : html`<button type="button" class="btn btn-wa w-full" disabled>${icon('wa')}<span>Passer ma commande sur WhatsApp</span></button>
                <button type="button" class="btn btn-ghost w-full" disabled>${icon('mail')}<span>Commander par e-mail</span></button><p class="hint">Corrigez les points signalés pour pouvoir commander.</p>`}
          </div>
          <p class="hint mt-4">Envoyer la commande ne la valide pas : PIXEL PLAY confirme disponibilité, montant et modalités. <strong>Le stock n'est pas réservé</strong> avant cette confirmation.</p>
          <p class="mt-4 flex flex-wrap items-center gap-x-5"><a class="link" href="jeux.html">Continuer mes achats</a><button type="button" class="linkbtn danger" data-action="clear">Vider le panier</button></p>
        </aside>
      </div>`);
    if (focus) (root.querySelector(`[data-action="${focus.a}"][data-id="${focus.id}"]:not([disabled])`) || root.querySelector(`[data-action="${focus.a}"]:not([disabled])`))?.focus();
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    const { action, id } = b.dataset, cur = cart.qtyOf(id);
    if (action === 'inc') cart.setQty(id, cur + 1);
    else if (action === 'dec') cart.setQty(id, cur - 1);
    else if (action === 'del') cart.remove(id);
    else if (action === 'ack') cart.ackPrices();
    else if (action === 'clear' && window.confirm('Vider le panier ?')) cart.clear();
    else if (action === 'mail') openMailOrder(resolve(cart.items, state.products), b);
  });
  cart.on(render); onCatalog(render); render();
}
