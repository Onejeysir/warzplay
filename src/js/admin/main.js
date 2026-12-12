// Administration PIXEL PLAY — MODE SIMULATION. Routage par hash (#/produits…), connexion de démonstration, mise en page.
import { getSession, signIn, signOut, DEMO_ADMIN } from '../lib/sim/auth.js';
import { listProducts, listRequests } from '../lib/sim/db.js';
import { stockStatus } from '../lib/product.js';
import { icon } from '../ui/icons.js';
import { initTheme, syncThemeButtons } from '../ui/theme.js';
import { isPersistent, subscribe } from '../lib/sim/store.js';
import { $, $$, html, mount, raw, toast } from './ui.js';
import { dashboard } from './dashboard.js';
import { productForm, productList } from './products.js';
import { inventory } from './inventory.js';
import { categories } from './categories.js';
import { requestDetail, requestList } from './requests.js';
import { settings } from './settings.js';
import { orders } from './orders.js';
import { users } from './users.js';
import { demoOn, setDemo } from './fake.js';

const IC = {
  home: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z', box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', bars: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  cart: 'M3 4h2l2.4 11h10.2L20 7H6M9 20v.01M17 20v.01', mail: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .5 3.5 2 3.5 5.5',
  cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .5-1.5-1.5.5-2-3-1-1 2h-2l-1-2-3 1 .5 2L6 8.5 4 8l-1 3 2 1v2l-2 1 1 3 2-.5L7.5 19l-.5 2 3 1 1-2h2l1 2 3-1-.5-2 1.5-1.5 2 .5 1-3-2-1z',
};
// Menu : groupes → [clé de route, libellé, icône, fictif ?]. « Fictif » = section alimentée par des données d'exemple (fake.js).
const NAV = [
  ['Pilotage', [['', 'Tableau de bord', 'home']]],
  ['Catalogue', [['produits', 'Produits', 'box'], ['categories', 'Catégories', 'grid'], ['stocks', 'Stocks', 'bars']]],
  ['Ventes', [['commandes', 'Commandes', 'cart', true], ['demandes', 'Demandes de rachat', 'mail']]],
  ['Équipe', [['utilisateurs', 'Utilisateurs', 'users', true]]],
  ['Système', [['parametres', 'Paramètres', 'cog']]],
];
const TITLES = { '': 'Tableau de bord', produits: 'Produits', stocks: 'Stocks', categories: 'Catégories', commandes: 'Commandes', demandes: 'Demandes de rachat', utilisateurs: 'Utilisateurs', parametres: 'Paramètres' };
const root = $('#root');
let unsub = null, shellOn = false;

const route = () => { const [a = '', b = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { a, b: decodeURIComponent(b) }; };
const go = (h) => { location.hash = h; };

function loginView() {
  shellOn = false;
  document.title = 'Connexion | Administration PIXEL PLAY';
  mount(root, html`
  <div class="grid min-h-screen place-items-center bg-mist px-4 py-10">
    <div class="w-full max-w-[440px]">
      <p class="mb-6 flex items-center justify-between gap-3"><a class="link" href="index.html">← Retour au site</a><button type="button" class="iconbtn theme-btn" aria-label="Activer le mode sombre"><span class="i-moon">${icon('moon')}</span><span class="i-sun">${icon('sun')}</span></button></p>
      <form id="login" class="panel p-6 sm:p-8" novalidate>
        <img src="assets/img/logo.png" alt="" width="48" height="48" class="logo-light h-12 w-12"><img src="assets/img/logo-white.png" alt="" width="48" height="48" class="logo-dark h-12 w-12">
        <h1 class="mt-4 !text-4xl">Administration</h1>
        <p class="mt-1 text-mute">Espace de gestion PIXEL PLAY (démonstration).</p>
        <p class="notice warn mt-5">Mode simulation : les données restent dans ce navigateur et cette connexion n'est pas sécurisée. Ne l'utilisez pas en production.</p>
        <div class="mt-5 grid gap-4">
          <div><label class="label" for="email">Adresse e-mail</label><input class="field" id="email" name="email" type="email" autocomplete="username" required></div>
          <div><label class="label" for="password">Mot de passe</label><div class="flex gap-2"><input class="field" id="password" name="password" type="password" autocomplete="current-password" required><button type="button" class="btn btn-ghost btn-sm flex-none" data-toggle aria-pressed="false">Afficher</button></div></div>
        </div>
        <p id="login-err" class="err mt-3" role="alert"></p>
        <button class="btn mt-4 w-full" type="submit">Se connecter</button>
        <div class="mt-6 border-t border-line pt-4 text-sm text-mute">
          <p>Compte de démonstration : <strong class="text-ink">${DEMO_ADMIN.email}</strong> / <strong class="text-ink">${DEMO_ADMIN.password}</strong></p>
          <button type="button" class="linkbtn mt-1" data-fill>Remplir les identifiants de démonstration</button>
        </div>
      </form>
    </div>
  </div>`);
  const f = $('#login');
  f.addEventListener('click', (e) => {
    if (e.target.closest('[data-fill]')) { $('#email').value = DEMO_ADMIN.email; $('#password').value = DEMO_ADMIN.password; $('#password').focus(); }
    const t = e.target.closest('[data-toggle]');
    if (t) { const p = $('#password'), show = p.type === 'password'; p.type = show ? 'text' : 'password'; t.textContent = show ? 'Masquer' : 'Afficher'; t.setAttribute('aria-pressed', String(show)); }
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const r = signIn($('#email').value, $('#password').value);
    if (!r.ok) { $('#login-err').textContent = r.error; $('#password').value = ''; $('#password').focus(); return; }
    render();
  });
  syncThemeButtons();
  $('#email').focus();
}

const sv = (d) => `<svg viewBox="0 0 24 24" class="h-5 w-5 flex-none" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const initials = (n) => String(n || '?').split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function shell(session) {
  shellOn = true;
  mount(root, html`
  <div class="min-h-screen lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
    <a class="skip" href="#view">Aller au contenu</a>
    <aside id="side" class="flex flex-col bg-side text-white lg:sticky lg:top-0 lg:h-screen" aria-label="Menu d'administration">
      <div class="flex h-16 flex-none items-center justify-between gap-2 border-b border-white/10 px-4"><a class="flex items-center gap-2.5 no-underline" href="#/"><img src="assets/img/logo-white.png" alt="" width="36" height="36" class="h-9 w-9"><span class="font-display text-2xl font-extrabold italic uppercase leading-none">Pixel Play</span></a><button type="button" class="iconbtn !text-white hover:!bg-white/10 lg:hidden" data-close aria-label="Fermer le menu"><svg viewBox="0 0 24 24" class="h-5 w-5"><path d="m5 5 14 14M19 5 5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>
      <nav class="flex-1 overflow-y-auto py-2" aria-label="Sections">
        ${NAV.map(([group, items]) => html`<p class="mt-3 px-4 pb-1 text-xs font-semibold text-white/60">${group}</p>${items.map(([k, l, ic, fake]) => html`<a class="side-link" href="#/${k}" data-nav="${k}">${raw(sv(IC[ic]))}<span class="flex-1">${l}</span>${k === 'demandes' ? html`<span id="req-badge" hidden class="bg-violet px-1.5 text-xs font-bold text-smoke"></span>` : ''}${fake ? html`<span class="bg-white/15 px-1.5 text-[0.6875rem] font-semibold text-white" title="Données fictives (démonstration)">Fictif</span>` : ''}</a>`)}`)}
      </nav>
      <div class="flex-none border-t border-white/10 py-2"><a class="side-link" href="index.html">${raw(sv('M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10'))}Voir le site</a><button type="button" class="side-link w-full cursor-pointer bg-transparent text-left" data-logout>${raw(sv('M9 4H5v16h4M16 8l4 4-4 4M20 12H9'))}Déconnexion</button></div>
    </aside>
    <div class="flex min-w-0 flex-col">
      <header class="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-surface px-3 sm:gap-3 sm:px-6">
        <button type="button" class="iconbtn lg:hidden" data-open aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="side"><svg viewBox="0 0 24 24" class="h-5 w-5"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
        <p id="crumb" class="min-w-0 flex-1 truncate font-display text-xl font-extrabold italic uppercase sm:text-2xl"></p>
        <span class="pill pill-low hidden md:inline-flex" title="Les données restent dans ce navigateur">Mode simulation</span>
        <button type="button" class="iconbtn theme-btn" aria-label="Activer le mode sombre"><span class="i-moon">${icon('moon')}</span><span class="i-sun">${icon('sun')}</span></button>
        <div class="relative">
          <button type="button" id="bell" class="iconbtn relative" aria-label="Notifications" aria-expanded="false" aria-controls="notif">${icon('bell')}<span id="bell-n" hidden class="absolute right-0.5 top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-violet px-1 text-[0.6875rem] font-bold text-smoke"></span></button>
          <section id="notif" hidden aria-label="Notifications" class="fixed inset-x-3 top-[68px] z-40 max-h-[75vh] overflow-y-auto border border-line bg-surface shadow-soft sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]">
            <div class="border-b border-line px-4 py-3"><h2 class="!text-xl">Notifications</h2><p class="text-xs text-mute">Alertes calculées sur vos données réelles de la simulation.</p></div>
            <ul id="notif-list" class="divide-y divide-line"></ul>
          </section>
        </div>
        <span class="hidden items-center gap-2 border-l border-line pl-3 sm:flex"><span class="flex h-9 w-9 items-center justify-center rounded-full bg-violet font-display text-base font-extrabold italic text-smoke" aria-hidden="true">${initials(session.full_name)}</span><span class="hidden text-sm font-semibold lg:inline">${session.full_name}</span></span>
        <button type="button" class="btn btn-ghost btn-sm hidden sm:inline-flex" data-logout>Déconnexion</button>
      </header>
      <p class="border-b border-line bg-warn-note px-4 py-2 text-[0.8125rem] text-warn sm:px-6" role="note">Simulation : données enregistrées uniquement dans ce navigateur, non partagées entre appareils. Cette administration n'est pas un système sécurisé de production.</p>
      <main id="view" tabindex="-1" class="min-w-0 flex-1 p-4 outline-none sm:p-6 lg:p-8"></main>
    </div>
  </div>
  <div id="drawer-overlay" hidden></div>`);
  syncThemeButtons();
}

// Écouteurs posés une seule fois (le menu est reconstruit à chaque connexion, pas ces écouteurs).
const setDrawer = (o) => { const side = $('#side'); if (!side) return; side.classList.toggle('open', o); $('#drawer-overlay').hidden = !o; $('[data-open]').setAttribute('aria-expanded', String(o)); if (o) $('a', side).focus(); };
const setNotif = (o, focus = false) => { const pop = $('#notif'), bell = $('#bell'); if (!pop) return; pop.hidden = !o; bell.setAttribute('aria-expanded', String(o)); if (!o && focus) bell.focus(); };
root.addEventListener('click', (e) => {
  if (e.target.closest('[data-open]')) setDrawer(true);
  else if (e.target.closest('[data-close]') || e.target.id === 'drawer-overlay' || e.target.closest('#side a')) setDrawer(false);
  if (e.target.closest('[data-logout]')) { signOut(); location.hash = ''; render(); return; }
  if (e.target.closest('#bell')) { setNotif($('#notif').hidden); return; }
  if ($('#notif') && (!e.target.closest('#notif') || e.target.closest('#notif a'))) setNotif(false);
  if (e.target.closest('[data-demo-toggle]')) { setDemo(!demoOn()); render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setDrawer(false); if ($('#notif') && !$('#notif').hidden) setNotif(false, true); } });

// Pastille « demandes » du menu et cloche de notifications : tout est calculé sur les données réelles de la simulation.
async function badge() {
  const [reqs, prods] = await Promise.all([listRequests(), listProducts()]);
  const pend = reqs.filter((r) => r.status === 'new'), b = $('#req-badge');
  if (b) { b.textContent = pend.length; b.hidden = pend.length === 0; }
  const st = (p) => stockStatus(p.stock_quantity, p.stock_alert_threshold, p.availability_enabled);
  const out = prods.filter((p) => st(p) === 'out'), low = prods.filter((p) => st(p) === 'low');
  const names = (l) => `${l.slice(0, 3).map((p) => p.name).join(', ')}${l.length > 3 ? ` et ${l.length - 3} autre${l.length > 4 ? 's' : ''}` : ''}`;
  const items = [
    out.length && { tone: 'bg-bad', href: '#/stocks', title: `${out.length} produit${out.length > 1 ? 's' : ''} en rupture`, text: names(out) },
    low.length && { tone: 'bg-warn', href: '#/stocks', title: `${low.length} produit${low.length > 1 ? 's' : ''} bientôt épuisé${low.length > 1 ? 's' : ''}`, text: names(low) },
    pend.length && { tone: 'bg-violet', href: pend.length === 1 ? `#/demandes/${pend[0].id}` : '#/demandes', title: `${pend.length} demande${pend.length > 1 ? 's' : ''} de rachat en attente`, text: pend.slice(0, 3).map((r) => `${r.brand} ${r.model}`).join(', ') },
  ].filter(Boolean);
  const n = $('#bell-n'), list = $('#notif-list'), bell = $('#bell'); if (!n || !list) return;
  n.textContent = items.length; n.hidden = items.length === 0;
  bell.setAttribute('aria-label', items.length ? `Notifications, ${items.length} à traiter` : 'Notifications, aucune');
  mount(list, items.length ? html`${items.map((i) => html`<li><a class="flex items-start gap-3 px-4 py-3 no-underline hover:bg-mist" href="${i.href}"><span class="mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${i.tone}" aria-hidden="true"></span><span class="min-w-0"><span class="block font-semibold">${i.title}</span><span class="block text-sm text-mute">${i.text}</span></span></a></li>`)}` : html`<li class="px-4 py-6 text-center text-sm text-mute">Rien à signaler : stocks suffisants, aucune demande en attente.</li>`);
}

async function render() {
  const session = getSession();
  if (!session) { if (unsub) { unsub(); unsub = null; } loginView(); return; }
  if (!shellOn || !$('#view')) shell(session);
  const { a, b } = route(), view = $('#view');
  view.onclick = view.onchange = view.oninput = view.onsubmit = null;
  $$('#side [data-nav]').forEach((l) => (l.dataset.nav === a ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current')));
  const title = TITLES[a] ?? 'Page introuvable';
  $('#crumb').textContent = title; document.title = `${title} | Administration PIXEL PLAY`;
  view.dataset.form = '';
  try {
    if (a === '') await dashboard(view);
    else if (a === 'produits') await (b ? productForm(view, b, go) : productList(view, go));
    else if (a === 'stocks') await inventory(view);
    else if (a === 'categories') await categories(view);
    else if (a === 'commandes') orders(view);
    else if (a === 'utilisateurs') users(view, session);
    else if (a === 'demandes') await (b ? requestDetail(view, b, go) : requestList(view));
    else if (a === 'parametres') await settings(view, go);
    else mount(view, html`<h1>Page introuvable</h1><p class="mt-3"><a class="btn" href="#/">Tableau de bord</a></p>`);
  } catch (e) { console.error(e); mount(view, html`<div class="notice error" role="alert">Impossible d'afficher cette page : ${e.message}</div>`); }
  badge();
  if (!unsub) unsub = subscribe(({ external }) => { if (external && !$('#view')?.dataset.form) render(); else badge(); });
}

if (!isPersistent()) setTimeout(() => toast("Stockage du navigateur indisponible : les modifications seront perdues à la fermeture de l'onglet.", 'error'), 500);
window.addEventListener('hashchange', () => { $('#notif') && ($('#notif').hidden = true); $('#bell')?.setAttribute('aria-expanded', 'false'); render(); $('#view')?.focus({ preventScroll: true }); window.scrollTo(0, 0); });
initTheme();
render();
