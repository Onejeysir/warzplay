// ════════════════════════════════════════════════════════════════════════════════════════
//  DONNÉES FICTIVES — démonstration visuelle du tableau de bord uniquement.
//
//  Rien de ce fichier ne vient de la base du site et rien n'y est écrit : les vraies commandes
//  passent par WhatsApp ou par e-mail et ne sont PAS enregistrées dans cette administration.
//  Les noms, montants et dates ci-dessous sont inventés (générateur pseudo-aléatoire à graine fixe :
//  les mêmes chiffres s'affichent à chaque visite). Pour brancher de vraies commandes, remplacez
//  fakeOrders() / fakeUsers() / fakeSeries() par des lectures de votre base (voir GUIDE-MODIFICATION.md).
// ════════════════════════════════════════════════════════════════════════════════════════

export const FAKE_LABEL = 'Données fictives (démonstration)';
export const FAKE_NOTE = "Ces chiffres sont inventés pour montrer l'aspect du tableau de bord. Ils ne viennent pas de vos ventes réelles.";

const DEMO_KEY = 'pixelplay-admin-demo';
export const demoOn = () => { try { return localStorage.getItem(DEMO_KEY) !== 'off'; } catch { return true; } };
export const setDemo = (on) => { try { localStorage.setItem(DEMO_KEY, on ? 'on' : 'off'); } catch { /* stockage indisponible : le choix vaut pour cette page */ } };

// Générateur pseudo-aléatoire (mulberry32) : même graine, mêmes valeurs.
const rng = (seed) => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const DAY = 864e5;
const round500 = (n) => Math.round(n / 500) * 500;
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

export const ORDER_STATUS = { new: 'Nouvelle', confirmed: 'Confirmée', delivered: 'Livrée', cancelled: 'Annulée' };
export const ORDER_PILL = { new: 'pill-new', confirmed: 'pill-low', delivered: 'pill-ok', cancelled: 'pill-ko' };
export const CHANNELS = { whatsapp: 'WhatsApp', email: 'E-mail' };
export const USER_ROLES = { admin: 'Administrateur', manager: 'Gestionnaire', customer: 'Client' };

const FIRST = ['Aïcha', 'Brice', 'Carine', 'Davy', 'Estelle', 'Franck', 'Grâce', 'Hervé', 'Inès', 'Joël', 'Karelle', 'Landry', 'Mireille', 'Noël', 'Océane', 'Patrick', 'Rosine', 'Steve', 'Thérèse', 'Ulrich', 'Vanessa', 'Wilfried', 'Yvan', 'Zoé'];
const CITIES = ['Douala', 'Douala', 'Douala', 'Yaoundé', 'Bafoussam', 'Kribi', 'Limbé', 'Buea'];
// Lignes d'exemple : [libellé, catégorie, prix mini, prix maxi]
const LINES = [['Console PS5', 'Consoles', 350000, 450000], ['Console PS4', 'Consoles', 140000, 220000], ['Jeu PS5', 'Jeux', 25000, 45000], ['Jeu PS4', 'Jeux', 12000, 30000], ['Ordinateur portable', 'Appareils', 180000, 450000], ['Téléphone', 'Appareils', 60000, 300000], ['Manette', 'Consoles', 25000, 45000]];

let cache = null;

function build() {
  const now = Date.now(), r = rng(20260601);

  // 60 jours de commandes : les 30 derniers jours affichés, les 30 précédents servent aux variations.
  const daily = Array.from({ length: 60 }, (_, k) => {
    const date = new Date(now - (59 - k) * DAY), weekend = [0, 6].includes(date.getDay());
    const orders = Math.max(2, Math.round(5 + r() * 7 + (weekend ? 3 : 0) + k / 20));
    return { date, orders, revenue: round500(orders * (55000 + r() * 90000)) };
  });

  // 12 mois de ventes, croissance régulière avec du bruit.
  const first = new Date(now); first.setDate(1);
  const monthly = Array.from({ length: 12 }, (_, k) => {
    const d = new Date(first.getFullYear(), first.getMonth() - (11 - k), 1);
    return { date: d, orders: Math.round(150 + k * 14 + r() * 60), revenue: round500(2200000 + k * 190000 + r() * 800000) };
  });

  // 60 commandes : les récentes sont « Nouvelle » ou « Confirmée », les anciennes « Livrée » ou « Annulée ».
  const orders = Array.from({ length: 60 }, (_, k) => {
    const age = Math.floor(k * 0.95 + r() * 2), created = new Date(now - age * DAY - Math.floor(r() * DAY * 0.6));
    const lines = Array.from({ length: 1 + Math.floor(r() * 3) }, () => { const [label, cat, lo, hi] = pick(r, LINES); return { label, cat, qty: 1 + (r() > 0.85 ? 1 : 0), price: round500(lo + r() * (hi - lo)) }; });
    const status = age < 2 ? pick(r, ['new', 'new', 'confirmed']) : age < 8 ? pick(r, ['confirmed', 'delivered', 'delivered', 'new']) : r() < 0.14 ? 'cancelled' : 'delivered';
    return {
      id: `DEMO-${String(60 - k).padStart(4, '0')}`, created, status, channel: r() < 0.72 ? 'whatsapp' : 'email',
      customer: `${pick(r, FIRST)} ${String.fromCharCode(65 + Math.floor(r() * 26))}.`, city: pick(r, CITIES), lines,
      items: lines.reduce((n, l) => n + l.qty, 0), total: lines.reduce((n, l) => n + l.price * l.qty, 0),
    };
  });

  // 40 utilisateurs : adresses sur example.com (domaine réservé aux exemples, il ne peut joindre personne).
  const users = Array.from({ length: 40 }, (_, k) => {
    const first = pick(r, FIRST), initial = String.fromCharCode(65 + Math.floor(r() * 26)), role = k === 0 ? 'admin' : k < 3 ? 'manager' : 'customer';
    return {
      id: `U-${String(k + 1).padStart(3, '0')}`, name: `${first} ${initial}.`, role, active: r() > 0.16, city: pick(r, CITIES),
      email: `${first.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()}.${initial.toLowerCase()}${k + 1}@example.com`,
      joined: new Date(now - Math.floor(3 + r() * 520) * DAY), lastSeen: new Date(now - Math.floor(r() * 40) * DAY), orders: role === 'customer' ? Math.floor(r() * 9) : 0,
    };
  });
  return { daily, monthly, orders, users };
}

const data = () => (cache ||= build());
export const fakeOrders = () => data().orders;
export const fakeUsers = () => data().users;
export const fakeDaily = () => data().daily.slice(30);
export const fakeMonthly = () => data().monthly;

// Indicateurs du tableau de bord : 30 derniers jours et variation face aux 30 jours précédents.
export function fakeKpis() {
  const { daily, orders, users } = data(), cur = daily.slice(30), prev = daily.slice(0, 30);
  const sum = (a, k) => a.reduce((n, d) => n + d[k], 0), pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : 0);
  const o = sum(cur, 'orders'), op = sum(prev, 'orders'), rev = sum(cur, 'revenue'), revp = sum(prev, 'revenue');
  const avg = Math.round(rev / o), avgp = Math.round(revp / op);
  const fresh = users.filter((u) => u.role === 'customer' && Date.now() - u.joined < 30 * DAY).length;
  return {
    orders: { value: o, delta: pct(o, op), spark: cur.map((d) => d.orders) },
    revenue: { value: rev, delta: pct(rev, revp), spark: cur.map((d) => d.revenue) },
    basket: { value: avg, delta: pct(avg, avgp), spark: cur.map((d) => (d.orders ? Math.round(d.revenue / d.orders) : 0)) },
    customers: { value: users.filter((u) => u.role === 'customer').length, fresh },
    byStatus: Object.keys(ORDER_STATUS).map((k) => ({ key: k, label: ORDER_STATUS[k], n: orders.filter((x) => x.status === k).length })),
  };
}
