import { MOVEMENT_REASONS, fmtDate } from '../lib/admin.js';
import { categoryType, stockStatus } from '../lib/product.js';
import { adjustStock, listCategories, listMovements, listProducts } from '../lib/sim/db.js';
import { dataTable } from './table.js';
import { empty, head, html, mount, run, sel, stockPill, thumb, $ } from './ui.js';

export async function inventory(view) {
  const [prods, cats, mov] = await Promise.all([listProducts(), listCategories(), listMovements()]);
  const by = new Map(cats.map((c) => [c.id, c])), types = new Map(cats.map((c) => [c.id, categoryType(c, by)]));
  const st = (p) => stockStatus(p.stock_quantity, p.stock_alert_threshold, p.availability_enabled);
  mount(view, html`
    ${head('Stocks', "Ajustez les quantités ; chaque modification est enregistrée dans l'historique.")}
    <div id="it"></div>
    <section class="mt-10"><h2 class="mb-4 !text-3xl">Historique des mouvements</h2>
      ${mov.length ? html`<div class="panel relative overflow-x-auto"><table class="tbl"><thead><tr><th>Date</th><th>Produit</th><th>Mouvement</th><th>Nouveau stock</th><th>Motif</th></tr></thead><tbody>
        ${mov.slice(0, 40).map((m) => html`<tr><td data-label="Date" class="whitespace-nowrap">${fmtDate(m.created_at)}</td><td data-label="Produit" class="font-semibold">${m.product_name}</td><td data-label="Mouvement" class="font-bold tabular-nums ${m.changed_quantity >= 0 ? 'text-ok' : 'text-bad'}">${m.changed_quantity > 0 ? '+' : ''}${m.changed_quantity}</td><td data-label="Nouveau stock" class="tabular-nums">${m.new_quantity}</td><td data-label="Motif">${m.reason}</td></tr>`)}</tbody></table></div>` : empty('Aucun mouvement enregistré.')}
    </section>`);
  dataTable($('#it'), {
    id: 'it', rows: prods, size: 8, wide: true, placeholder: 'Nom ou référence', noun: ['produit', 'produits'],
    search: (p) => `${p.name} ${p.reference}`,
    filters: [{ key: 'st', label: 'État du stock', options: [['out', 'Ruptures'], ['low', 'Bientôt épuisés'], ['available', 'Disponibles'], ['disabled', 'Indisponibles']], test: (p, v) => st(p) === v }],
    sorts: [['stock', 'Stock croissant', (a, b) => a.stock_quantity - b.stock_quantity], ['name', 'Nom (A → Z)', (a, b) => a.name.localeCompare(b.name, 'fr')], ['stockd', 'Stock décroissant', (a, b) => b.stock_quantity - a.stock_quantity]],
    emptyTitle: 'Aucun produit dans cet état.', noneTitle: 'Aucun produit au catalogue.',
    columns: [
      { label: 'Produit', main: true, cell: (p) => html`<div class="flex min-w-0 items-center gap-3">${thumb(p, types, 'h-10 w-10')}<span class="min-w-0 truncate text-left font-semibold">${p.name}</span></div>` },
      { label: 'Stock', cls: 'font-bold tabular-nums', cell: (p) => p.stock_quantity },
      { label: 'Seuil', cls: 'tabular-nums', cell: (p) => p.stock_alert_threshold },
      { label: 'Statut', cell: (p) => stockPill(st(p)) },
      { label: 'Ajuster', cell: (p) => html`<form class="flex flex-wrap items-center justify-end gap-2" data-adjust="${p.id}"><input class="field !w-20" type="number" min="0" inputmode="numeric" value="${p.stock_quantity}" name="qty" aria-label="Nouvelle quantité de ${p.name}"><select class="field !w-44" name="reason" aria-label="Motif">${MOVEMENT_REASONS.map((r) => html`<option>${r}</option>`)}</select><button class="btn btn-sm" type="submit">Appliquer</button></form>` },
    ],
  });
  view.onsubmit = async (e) => {
    const f = e.target.closest('[data-adjust]'); if (!f) return; e.preventDefault();
    const v = f.elements.qty.value.trim();
    if (!/^\d+$/.test(v)) { f.elements.qty.focus(); return run(() => { throw new Error('Quantité : nombre entier (0 ou plus).'); }); }
    if ((await run(() => adjustStock(f.dataset.adjust, Number(v), f.elements.reason.value), 'Stock mis à jour')).ok) inventory(view);
  };
}
