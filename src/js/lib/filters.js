import { DEVICE_CATS, deviceCat } from './devices.js';
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Mots que l'on tape naturellement pour désigner une catégorie.
const SYNONYMS = { ordinateur: 'pc laptop portable bureau', telephone: 'smartphone mobile portable gsm', console: 'playstation manette', 'jeu-physique': 'jeu jeux disque cd blu-ray', 'jeu-numerique': 'jeu jeux numerique digital dematerialise' };
const label = (p) => DEVICE_CATS.find((c) => c.key === deviceCat(p))?.label || '';

// Texte consultable d'un produit, du plus important (le nom) au moins important.
const fields = (p) => [norm(p.name), norm(`${p.brand || ''} ${p.variant || ''}`), norm(`${p.platform || ''} ${p.condition || ''} ${label(p)} ${SYNONYMS[deviceCat(p) || p.type] || ''}`)];

// Chaque mot saisi doit se retrouver quelque part dans le produit (ET) ; plus le mot est dans un champ important, plus le score est élevé.
export function searchScore(p, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  const [name, brand, rest] = fields(p); let score = 0;
  const starts = (text, w) => text.split(/[^a-z0-9]+/).some((t) => t.startsWith(w)); // le mot saisi commence un mot du texte
  for (const w of words) {
    if (starts(name, w)) score += 4; else if (name.includes(w) && w.length > 2) score += 3;
    else if (starts(brand, w)) score += 2; else if (starts(rest, w)) score += 1; else return 0;
  }
  return score;
}

// f : q, cat (catégorie d'appareil), platform, brand, ram, storage, condition, variant, minPrice, maxPrice, inStock, sort.
export function filterProducts(list, f = {}) {
  const scored = list.map((p) => ({ p, s: f.q ? searchScore(p, f.q) : 1 })).filter(({ p, s }) =>
    s > 0 && (!f.cat || deviceCat(p) === f.cat) &&
    (!f.platform || p.platform === f.platform) && (!f.brand || p.brand === f.brand) &&
    (!f.ram || p.ram === f.ram) && (!f.storage || p.storage === f.storage) && (!f.condition || p.condition === f.condition) &&
    (!f.variant || p.variant === f.variant) && (!f.minPrice || p.price >= +f.minPrice) &&
    (!f.maxPrice || p.price <= +f.maxPrice) && (!f.inStock || p.stock));
  if (f.q && !f.sort) scored.sort((a, b) => b.s - a.s); // pertinence (tri stable : l'ordre du catalogue départage les égalités)
  let r = scored.map((x) => x.p);
  if (f.sort === 'asc') r = [...r].sort((a, b) => a.price - b.price);
  if (f.sort === 'desc') r = [...r].sort((a, b) => b.price - a.price);
  return r;
}
