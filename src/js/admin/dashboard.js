// Tableau de bord. Deux zones nettement séparées :
//  1. « Catalogue et demandes » : chiffres RÉELS, calculés sur les données de la simulation (produits, stocks, demandes de rachat).
//  2. « Commandes et ventes »   : données FICTIVES (fake.js), étiquetées comme telles, masquables, jamais mêlées aux vraies.
import { stockStatus } from '../lib/product.js';
import { REQUEST_STATUS, fmtDate } from '../lib/admin.js';
import { listCategories, listMovements, listProducts, listRequests } from '../lib/sim/db.js';
import { barChart, chartFrame, compact, donut, lineChart, mountChart, nf, spark } from './charts.js';
import { FAKE_LABEL, ORDER_PILL, ORDER_STATUS, demoOn, fakeDaily, fakeKpis, fakeMonthly, fakeOrders } from './fake.js';
import { demoBanner, demoTag, formatPrice, head, html, mount, raw, stockPill, $ } from './ui.js';

const I = {
  box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10', alert: 'M12 3l10 18H2zM12 10v5M12 18v.01', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', mail: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
  cart: 'M3 4h2l2.4 11h10.2L20 7H6M9 20v.01M17 20v.01', coin: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 10c0-1.5 1.3-2 3-2s3 .5 3 2-1.5 1.8-3 2-3 .5-3 2 1.3 2 3 2 3-.5 3-2M12 6.5V8m0 8v1.5', basket: 'M5 9h14l-1.5 10h-11zM9 9l3-5 3 5', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .5 3.5 2 3.5 5.5',
};
const icon = (k) => html`<span class="flex h-10 w-10 flex-none items-center justify-center bg-violet-lav text-violet-dark" aria-hidden="true"><svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${I[k]}"/></svg></span>`;

// Carte d'indicateur. bar = { pct, cls, text } : jauge de proportion ; extra : contenu libre (tendance, mini-courbe).
const kpi = ({ label, value, note = '', tone = '', ic, bar, extra = '', tag = '' }) => html`
  <article class="kpi flex flex-col">
    <div class="flex items-start justify-between gap-3"><p class="min-w-0 text-sm font-semibold text-mute">${label}</p>${ic ? icon(ic) : ''}</div>
    <p class="mt-1 break-words font-display text-[2.6rem] font-extrabold italic leading-none sm:text-5xl ${tone}">${value}</p>
    ${note ? html`<p class="mt-2 text-sm text-mute">${note}</p>` : ''}
    ${bar ? html`<div class="mt-auto pt-4"><div class="h-1.5 bg-mist" aria-hidden="true"><div class="h-1.5 ${bar.cls}" style="width:${Math.min(100, Math.max(bar.pct > 0 ? 3 : 0, bar.pct))}%"></div></div><p class="mt-1.5 text-xs text-mute">${bar.text}</p></div>` : ''}
    ${extra}${tag}
  </article>`;

const trend = (d) => html`<span class="inline-flex items-center gap-1 whitespace-nowrap text-sm font-bold ${d >= 0 ? 'text-ok' : 'text-bad'}"><span aria-hidden="true">${d >= 0 ? '▲' : '▼'}</span>${d >= 0 ? '+' : '−'}${Math.abs(d)} %<span class="sr"> par rapport aux 30 jours précédents</span></span>`;
const pct = (n, t) => (t ? Math.round((n / t) * 100) : 0);
const panelHead = (title, link, label) => html`<div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 class="!text-2xl">${title}</h2>${link ? html`<a class="link flex-none whitespace-nowrap text-sm" href="${link}">${label}</a>` : ''}</div>`;

export async function dashboard(view) {
  const [prods, reqs, mov, cats] = await Promise.all([listProducts(), listRequests(), listMovements(), listCategories()]);
  const st = (p) => stockStatus(p.stock_quantity, p.stock_alert_threshold, p.availability_enabled);
  const out = prods.filter((p) => st(p) === 'out'), low = prods.filter((p) => st(p) === 'low'), ok = prods.filter((p) => st(p) === 'available');
  const value = prods.reduce((n, p) => n + (p.promotional_price ?? p.price) * p.stock_quantity, 0);
  const pending = reqs.filter((r) => r.status === 'new'), max = Math.max(1, ...cats.map((c) => c.products));
  const feed = [
    ...mov.slice(0, 8).map((m) => ({ at: m.created_at, kind: 'stock', title: m.product_name, text: `Stock ${m.changed_quantity >= 0 ? '+' : ''}${m.changed_quantity} · ${m.reason}`, href: '#/stocks' })),
    ...reqs.slice(0, 8).map((r) => ({ at: r.created_at, kind: 'req', title: `${r.brand} ${r.model}`, text: `Demande de rachat · ${r.customer_name}`, href: `#/demandes/${r.id}` })),
  ].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 7);

  const on = demoOn(), k = on ? fakeKpis() : null;
  const demo = on ? html`
    <div class="mt-4 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      ${kpi({ label: 'Commandes (30 jours)', value: nf(k.orders.value), ic: 'cart', extra: html`<div class="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">${trend(k.orders.delta)}${raw(spark(k.orders.spark))}</div>` })}
      ${kpi({ label: "Chiffre d'affaires (30 jours)", value: compact(k.revenue.value), note: formatPrice(k.revenue.value), ic: 'coin', extra: html`<div class="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">${trend(k.revenue.delta)}${raw(spark(k.revenue.spark))}</div>` })}
      ${kpi({ label: 'Panier moyen', value: compact(k.basket.value), note: formatPrice(k.basket.value), ic: 'basket', extra: html`<div class="mt-3 flex flex-wrap items-end justify-between gap-x-2 gap-y-1">${trend(k.basket.delta)}${raw(spark(k.basket.spark))}</div>` })}
      ${kpi({ label: 'Clients', value: nf(k.customers.value), note: `dont ${k.customers.fresh} inscrits depuis 30 jours`, ic: 'users' })}
    </div>
    <div class="mt-4 grid gap-4 xl:grid-cols-2">
      <section class="panel" aria-labelledby="c1"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c1" class="!text-2xl">Commandes par jour</h2>${demoTag()}</div><div class="p-4">${raw(chartFrame('orders', 'Courbe du nombre de commandes par jour sur 30 jours (données fictives)'))}</div></section>
      <section class="panel" aria-labelledby="c2"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c2" class="!text-2xl">Ventes par mois</h2>${demoTag()}</div><div class="p-4">${raw(chartFrame('sales', 'Barres des ventes en FCFA par mois sur 12 mois (données fictives)'))}</div></section>
    </div>
    <div class="mt-4 grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <section class="panel" aria-labelledby="c3"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c3" class="!text-2xl">Commandes par statut</h2>${demoTag()}</div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-4 p-4">${raw(donut(k.byStatus.map((s) => ({ ...s, cls: { new: 'stroke-violet-mid', confirmed: 'stroke-violet', delivered: 'stroke-ok', cancelled: 'stroke-bad' }[s.key] }))))}
          <ul class="grid min-w-[180px] flex-1 gap-2 text-sm">${k.byStatus.map((s) => html`<li class="flex items-center justify-between gap-3"><span class="pill ${ORDER_PILL[s.key]}">${s.label}</span><span class="font-bold tabular-nums">${s.n}</span></li>`)}</ul></div></section>
      <section class="panel" aria-labelledby="c4"><div class="flex items-center justify-between gap-3 border-b border-line p-4"><h2 id="c4" class="!text-2xl">Dernières commandes</h2><span class="flex items-center gap-3">${demoTag()}<a class="link whitespace-nowrap text-sm" href="#/commandes">Tout voir</a></span></div>
        <ul class="divide-y divide-line">${fakeOrders().slice(0, 5).map((o) => html`<li class="flex items-center justify-between gap-3 px-4 py-3"><span class="min-w-0"><span class="block truncate font-semibold">${o.customer} <span class="font-mono text-xs font-normal text-mute">${o.id}</span></span><span class="block truncate text-sm text-mute">${o.lines.map((l) => l.label).join(', ')}</span></span><span class="flex flex-none flex-col items-end gap-1"><span class="font-bold tabular-nums">${nf(o.total)} FCFA</span><span class="pill ${ORDER_PILL[o.status]}">${ORDER_STATUS[o.status]}</span></span></li>`)}</ul></section>
    </div>` : '';

  mount(view, html`
    ${head('Tableau de bord', "Vue d'ensemble du catalogue, des stocks et des demandes de rachat.", html`<a class="btn btn-sm" href="#/produits/nouveau">Ajouter un produit</a><a class="btn btn-ghost btn-sm" href="index.html">Voir le site</a>`)}

    <section aria-labelledby="real-t">
      <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1"><h2 id="real-t" class="!text-3xl">Catalogue et demandes</h2><span class="pill pill-ok">Données réelles de la simulation</span></div>
      <div class="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        ${kpi({ label: 'Produits', value: prods.length, note: `${cats.length} catégories · stock ${formatPrice(value)}`, ic: 'box', bar: { pct: pct(ok.length, prods.length), cls: 'bg-violet', text: `${ok.length} disponible${ok.length > 1 ? 's' : ''} (${pct(ok.length, prods.length)} %)` } })}
        ${kpi({ label: 'Ruptures de stock', value: out.length, note: 'à réapprovisionner', tone: out.length ? 'text-bad' : '', ic: 'alert', bar: { pct: pct(out.length, prods.length), cls: 'bg-bad', text: `${pct(out.length, prods.length)} % du catalogue` } })}
        ${kpi({ label: 'Bientôt épuisés', value: low.length, note: "sous le seuil d'alerte", tone: low.length ? 'text-warn' : '', ic: 'clock', bar: { pct: pct(low.length, prods.length), cls: 'bg-warn', text: `${pct(low.length, prods.length)} % du catalogue` } })}
        ${kpi({ label: 'Demandes en attente', value: pending.length, note: `${reqs.length} demande${reqs.length > 1 ? 's' : ''} au total`, tone: pending.length ? 'text-violet-deep' : '', ic: 'mail', bar: { pct: pct(pending.length, reqs.length), cls: 'bg-violet-deep', text: `${pct(pending.length, reqs.length)} % des demandes` } })}
      </div>
      <div class="mt-4 grid gap-4 xl:grid-cols-2">
        <section class="panel" aria-labelledby="a1">${panelHead('Activité récente', '#/stocks', 'Historique')}
          ${feed.length ? html`<ul class="divide-y divide-line" id="a1">${feed.map((f) => html`<li><a class="flex items-start gap-3 px-4 py-3 no-underline hover:bg-mist" href="${f.href}"><span class="mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${f.kind === 'req' ? 'bg-violet' : 'bg-edge'}" aria-hidden="true"></span><span class="min-w-0 flex-1"><span class="block truncate font-semibold">${f.title}</span><span class="block truncate text-sm text-mute">${f.text}</span></span><span class="flex-none text-xs text-mute">${fmtDate(f.at)}</span></a></li>`)}</ul>` : html`<p class="p-4 text-mute">Aucune activité pour le moment.</p>`}
        </section>
        <section class="panel">${panelHead('À réapprovisionner', '#/stocks', 'Gérer les stocks')}
          ${out.length + low.length ? html`<ul class="divide-y divide-line">${[...out, ...low].slice(0, 6).map((p) => html`<li class="flex items-center justify-between gap-3 px-4 py-3"><a class="min-w-0 truncate font-semibold no-underline hover:underline" href="#/produits/${p.id}">${p.name}</a><span class="flex flex-none items-center gap-3"><span class="text-sm tabular-nums text-mute">${p.stock_quantity} en stock</span>${stockPill(st(p))}</span></li>`)}</ul>` : html`<p class="p-4 text-mute">Aucun produit à réapprovisionner.</p>`}
        </section>
        <section class="panel">${panelHead('Dernières demandes de rachat', '#/demandes', 'Tout voir')}
          ${reqs.length ? html`<ul class="divide-y divide-line">${reqs.slice(0, 5).map((r) => html`<li class="flex items-center justify-between gap-3 px-4 py-3"><a class="min-w-0 no-underline hover:underline" href="#/demandes/${r.id}"><span class="block truncate font-semibold">${r.brand} ${r.model}</span><span class="block truncate text-sm text-mute">${r.customer_name} · ${fmtDate(r.created_at)}</span></a><span class="pill flex-none ${r.status === 'new' ? 'pill-new' : r.status === 'accepted' ? 'pill-ok' : 'pill-ko'}">${REQUEST_STATUS[r.status]}</span></li>`)}</ul>` : html`<p class="p-4 text-mute">Aucune demande reçue sur ce navigateur.</p>`}
        </section>
        <section class="panel">${panelHead('Catalogue par catégorie')}
          <ul class="grid gap-3 p-4">${cats.map((c) => html`<li><div class="flex justify-between gap-3 text-sm"><span class="font-semibold">${c.name}</span><span class="tabular-nums text-mute">${c.products}</span></div><div class="mt-1 h-2 bg-mist" aria-hidden="true"><div class="h-2 bg-violet" style="width:${Math.round((c.products / max) * 100)}%"></div></div></li>`)}</ul>
        </section>
      </div>
    </section>

    <section class="mt-10" aria-labelledby="demo-t">
      <div class="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1"><h2 id="demo-t" class="!text-3xl">Commandes et ventes</h2><span class="pill pill-low">${FAKE_LABEL}</span></div>
      ${demoBanner(on, "Le site ne conserve pas les commandes (elles partent par WhatsApp ou par e-mail) : cette zone montre seulement à quoi ressemblerait un suivi des ventes.")}
      ${demo}
    </section>`);

  if (on) {
    const d = fakeDaily(), m = fakeMonthly(), fd = (x) => x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const tot = d.reduce((n, x) => n + x.orders, 0), tm = m.reduce((n, x) => n + x.revenue, 0);
    mountChart($('[data-chart=orders]', view), (w) => lineChart(w, { labels: d.map((x) => fd(x.date)), values: d.map((x) => x.orders), fmt: (v) => `${v} commande${v > 1 ? 's' : ''}`, caption: 'Commandes par jour (données fictives)', summary: `Total : ${tot} commandes sur 30 jours. Survolez le graphique pour le détail.` }));
    mountChart($('[data-chart=sales]', view), (w) => barChart(w, { labels: m.map((x) => x.date.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')), values: m.map((x) => x.revenue), fmt: (v) => `${nf(v)} FCFA`, caption: 'Ventes par mois en FCFA (données fictives)', summary: `Total sur 12 mois : ${nf(tm)} FCFA. Survolez une barre pour le détail.` }));
  }
}
