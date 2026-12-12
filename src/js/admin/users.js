// Utilisateurs — liste FICTIVE (voir fake.js) ; seul le bloc « Votre compte » est réel (session de simulation).
import { USER_ROLES, demoOn, fakeUsers } from './fake.js';
import { dataTable } from './table.js';
import { demoBanner, empty, head, html, mount, $ } from './ui.js';

const day = (d) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const initials = (n) => n.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
const avatar = (n) => html`<span class="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-violet-lav font-display text-base font-extrabold italic text-violet-dark" aria-hidden="true">${initials(n)}</span>`;

export function users(view, session) {
  const on = demoOn();
  const me = html`<section class="panel mb-4 flex items-center gap-4 p-4" aria-labelledby="me-t">${avatar(session.full_name)}<div class="min-w-0"><h2 id="me-t" class="!text-xl">Votre compte</h2><p class="truncate text-sm text-mute">${session.full_name} · ${session.email}</p></div><span class="pill pill-ok ml-auto">Connecté</span></section>`;
  if (!on) {
    mount(view, html`${head('Utilisateurs', "Comptes ayant accès à l'administration et clients.")}${me}${demoBanner(false)}
      <div class="mt-4">${empty('Aucun autre utilisateur enregistré.', "En mode simulation, un seul compte existe (le vôtre). Les comptes multiples demandent une vraie base d'authentification.")}</div>`);
    return;
  }
  const rows = fakeUsers();
  mount(view, html`
    ${head('Utilisateurs', `${rows.length} comptes d'exemple.`)}${me}
    ${demoBanner(true, "En mode simulation, un seul compte réel existe : le vôtre, ci-dessus. La liste ci-dessous est inventée.")}
    <div class="mt-4" id="ut"></div>`);
  dataTable($('#ut'), {
    id: 'ut', rows, size: 10, placeholder: 'Nom, e-mail ou ville', noun: ['utilisateur', 'utilisateurs'],
    search: (u) => `${u.name} ${u.email} ${u.city}`,
    filters: [
      { key: 'role', label: 'Rôle', options: Object.entries(USER_ROLES), test: (u, v) => u.role === v },
      { key: 'active', label: 'Statut', options: [['on', 'Actif'], ['off', 'Inactif']], test: (u, v) => (v === 'on') === u.active },
    ],
    sorts: [['name', 'Nom (A → Z)', (a, b) => a.name.localeCompare(b.name, 'fr')], ['recent', 'Inscription récente', (a, b) => b.joined - a.joined], ['seen', 'Dernière connexion', (a, b) => b.lastSeen - a.lastSeen], ['orders', "Nombre de commandes", (a, b) => b.orders - a.orders]],
    columns: [
      { label: 'Utilisateur', main: true, cell: (u) => html`<span class="flex min-w-0 items-center gap-3 text-left">${avatar(u.name)}<span class="min-w-0"><span class="block truncate font-semibold">${u.name}</span><span class="block truncate text-xs text-mute">${u.email}</span></span></span>` },
      { label: 'Rôle', cell: (u) => USER_ROLES[u.role] },
      { label: 'Ville', cell: (u) => u.city },
      { label: 'Inscrit le', cls: 'whitespace-nowrap', cell: (u) => day(u.joined) },
      { label: 'Dernière connexion', cls: 'whitespace-nowrap', cell: (u) => day(u.lastSeen) },
      { label: 'Commandes', cls: 'tabular-nums', cell: (u) => (u.role === 'customer' ? u.orders : '—') },
      { label: 'Statut', cell: (u) => html`<span class="pill ${u.active ? 'pill-ok' : 'pill-off'}">${u.active ? 'Actif' : 'Inactif'}</span>` },
    ],
  });
}
