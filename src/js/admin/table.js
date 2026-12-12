// Tableau de données réutilisable : recherche, filtres, tri et pagination. Utilisé par Produits, Stocks, Demandes, Commandes et Utilisateurs.
// Les écouteurs sont posés sur le conteneur : ils disparaissent avec lui quand la page est redessinée.
import { pageItems, paginate } from '../lib/paginate.js';
import { empty, html, mount, raw, $ } from './ui.js';

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * dataTable(host, {
 *   id, rows, columns: [{ label, cell: (row) => html, main?: true }],
 *   search: (row) => 'texte indexé', filters: [{ key, label, options: [[valeur, libellé]], test: (row, valeur) => bool }],
 *   sorts: [[clé, libellé, (a, b) => nombre]], size: 8, noun: ['résultat', 'résultats'], emptyTitle, emptyText, emptyAction
 * }) → { refresh(rows?) }
 */
export function dataTable(host, o) {
  const { id, columns, filters = [], sorts = [], size = 8, noun = ['résultat', 'résultats'] } = o;
  let rows = o.rows;
  const st = { q: '', page: 1, sort: sorts[0]?.[0] ?? '', f: Object.fromEntries(filters.map((x) => [x.key, ''])) };
  const grid = filters.length + (sorts.length ? 1 : 0) >= 3 ? 'xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]' : filters.length + (sorts.length ? 1 : 0) === 2 ? 'xl:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))]' : 'xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]';

  mount(host, html`
    <div class="panel overflow-hidden">
      <form class="grid gap-3 border-b border-line p-4 sm:grid-cols-2 ${grid}" role="search" novalidate>
        <div class="sm:col-span-2 xl:col-span-1"><label class="label" for="${id}-q">Rechercher</label><input class="field" id="${id}-q" type="search" autocomplete="off" placeholder="${o.placeholder || 'Rechercher…'}"></div>
        ${filters.map((x) => html`<div><label class="label" for="${id}-f-${x.key}">${x.label}</label><select class="field" id="${id}-f-${x.key}" data-f="${x.key}"><option value="">Tous</option>${x.options.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></div>`)}
        ${sorts.length ? html`<div><label class="label" for="${id}-sort">Trier par</label><select class="field" id="${id}-sort">${sorts.map(([k, l]) => html`<option value="${k}">${l}</option>`)}</select></div>` : ''}
      </form>
      <p id="${id}-n" class="border-b border-line px-4 py-2.5 text-sm font-semibold text-mute" role="status" aria-live="polite" tabindex="-1"></p>
      <div id="${id}-body" class="relative overflow-x-auto"></div>
      <nav id="${id}-pager" aria-label="Pagination" class="flex flex-wrap items-center justify-center gap-2 border-t border-line p-3" hidden></nav>
    </div>`);

  const body = $(`#${id}-body`, host), pager = $(`#${id}-pager`, host), count = $(`#${id}-n`, host);

  const visible = () => {
    const q = fold(st.q).trim().split(/\s+/).filter(Boolean);
    let list = rows.filter((r) => (!q.length || q.every((t) => fold(o.search(r)).includes(t))) && filters.every((x) => !st.f[x.key] || x.test(r, st.f[x.key])));
    const s = sorts.find((x) => x[0] === st.sort);
    if (s) list = [...list].sort(s[2]);
    return list;
  };

  const draw = () => {
    const list = visible(), pg = paginate(list, st.page, size); st.page = pg.page;
    const active = Boolean(st.q.trim()) || filters.some((x) => st.f[x.key]);
    count.textContent = list.length ? `${pg.from}–${pg.to} sur ${list.length} ${list.length > 1 ? noun[1] : noun[0]}${active ? ' (filtrés)' : ''}` : `0 ${noun[0]}`;
    if (!list.length) {
      mount(body, active ? empty(o.emptyTitle || 'Aucun résultat.', 'Modifiez la recherche ou les filtres.', html`<button type="button" class="btn btn-ghost btn-sm" data-reset>Réinitialiser</button>`) : empty(o.noneTitle || o.emptyTitle || 'Rien à afficher pour le moment.', o.noneText || o.emptyText || '', o.emptyAction || ''));
      pager.hidden = true; return;
    }
    mount(body, html`<table class="tbl ${o.wide ? 'tbl-wide' : ''}"><thead><tr>${columns.map((c) => html`<th scope="col">${c.srOnly ? html`<span class="sr">${c.label}</span>` : c.label}</th>`)}</tr></thead><tbody>
      ${pg.items.map((r) => html`<tr>${columns.map((c) => html`<td data-label="${c.main || c.srOnly ? '' : c.label}"${c.cls ? raw(` class="${c.cls}"`) : ''}>${c.cell(r)}</td>`)}</tr>`)}
    </tbody></table>`);
    pager.hidden = pg.pages <= 1;
    mount(pager, html`
      <button type="button" class="pg" data-goto="${pg.page - 1}" aria-label="Page précédente" ${pg.page <= 1 ? 'disabled' : ''}><span aria-hidden="true">‹</span><span class="ml-1 max-[479px]:hidden">Précédent</span></button>
      ${pageItems(pg.page, pg.pages).map((n) => (n === '…' ? html`<span class="pg-gap" aria-hidden="true">…</span>` : html`<button type="button" class="pg" data-goto="${n}" aria-label="Page ${n}" ${n === pg.page ? raw('aria-current="page"') : ''}>${n}</button>`))}
      <button type="button" class="pg" data-goto="${pg.page + 1}" aria-label="Page suivante" ${pg.page >= pg.pages ? 'disabled' : ''}><span class="mr-1 max-[479px]:hidden">Suivant</span><span aria-hidden="true">›</span></button>`);
  };

  const form = $('form', host);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => { if (e.target.type === 'search') { st.q = e.target.value; st.page = 1; draw(); } });
  form.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.f) { st.f[t.dataset.f] = t.value; st.page = 1; draw(); } else if (t.id === `${id}-sort`) { st.sort = t.value; st.page = 1; draw(); }
  });
  host.addEventListener('click', (e) => {
    const g = e.target.closest('[data-goto]');
    if (g && !g.disabled) { st.page = Number(g.dataset.goto); draw(); count.scrollIntoView({ block: 'nearest' }); count.focus({ preventScroll: true }); return; }
    if (e.target.closest('[data-reset]')) {
      st.q = ''; st.page = 1; filters.forEach((x) => { st.f[x.key] = ''; });
      $(`#${id}-q`, host).value = ''; host.querySelectorAll('select[data-f]').forEach((s) => { s.value = ''; }); draw();
    }
  });
  draw();
  return { refresh(next) { if (next) rows = next; draw(); } };
}
