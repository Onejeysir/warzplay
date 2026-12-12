// Commandes — DONNÉES FICTIVES (voir fake.js). Le site ne conserve aucune commande : elles partent par WhatsApp ou par e-mail.
import { CHANNELS, ORDER_PILL, ORDER_STATUS, demoOn, fakeOrders } from './fake.js';
import { dataTable } from './table.js';
import { demoBanner, empty, formatPrice, head, html, mount, $ } from './ui.js';
import { nf } from './charts.js';

const day = (d) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

export function orders(view) {
  const on = demoOn();
  if (!on) {
    mount(view, html`${head('Commandes', 'Suivi des commandes clients.')}${demoBanner(false)}
      <div class="mt-4">${empty('Aucune commande enregistrée ici.', 'Les commandes de vos clients arrivent par WhatsApp ou par e-mail : elles ne sont pas stockées dans cette administration.')}</div>`);
    return;
  }
  const rows = fakeOrders(), money = rows.filter((o) => o.status !== 'cancelled').reduce((n, o) => n + o.total, 0);
  mount(view, html`
    ${head('Commandes', `${rows.length} commandes d'exemple · ${formatPrice(money)} hors annulations.`)}
    ${demoBanner(true, "Les commandes réelles passent par WhatsApp ou par e-mail et ne sont pas enregistrées ici. Cette liste montre seulement comment elles pourraient s'afficher.")}
    <div class="mt-4" id="ot"></div>`);
  dataTable($('#ot'), {
    id: 'ot', rows, size: 10, placeholder: 'Référence, client, ville ou produit', noun: ['commande', 'commandes'],
    search: (o) => `${o.id} ${o.customer} ${o.city} ${o.lines.map((l) => l.label).join(' ')}`,
    filters: [
      { key: 'status', label: 'Statut', options: Object.entries(ORDER_STATUS), test: (o, v) => o.status === v },
      { key: 'channel', label: 'Canal', options: Object.entries(CHANNELS), test: (o, v) => o.channel === v },
    ],
    sorts: [['recent', 'Plus récentes', (a, b) => b.created - a.created], ['old', 'Plus anciennes', (a, b) => a.created - b.created], ['high', 'Montant décroissant', (a, b) => b.total - a.total], ['low', 'Montant croissant', (a, b) => a.total - b.total]],
    columns: [
      { label: 'Commande', main: true, cell: (o) => html`<span class="block text-left"><span class="block font-mono text-sm font-semibold">${o.id}</span><span class="block text-xs text-mute">${day(o.created)}</span></span>` },
      { label: 'Client', cell: (o) => html`<span class="block sm:text-left"><span class="block font-semibold">${o.customer}</span><span class="block text-xs text-mute">${o.city}</span></span>` },
      { label: 'Articles', cell: (o) => html`<span class="block max-w-[260px] truncate sm:max-w-none">${o.lines.map((l) => `${l.qty > 1 ? `${l.qty} × ` : ''}${l.label}`).join(', ')}</span>` },
      { label: 'Canal', cell: (o) => CHANNELS[o.channel] },
      { label: 'Montant', cls: 'whitespace-nowrap font-bold tabular-nums', cell: (o) => `${nf(o.total)} FCFA` },
      { label: 'Statut', cell: (o) => html`<span class="pill ${ORDER_PILL[o.status]}">${ORDER_STATUS[o.status]}</span>` },
    ],
  });
}
