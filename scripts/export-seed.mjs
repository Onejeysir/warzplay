// Transforme le catalogue de src/js/lib/data.js en SQL pour Supabase.
//   node scripts/export-seed.mjs > catalogue.sql      puis collez catalogue.sql dans Supabase > SQL Editor.
// Les produits sont marqués is_demo = true tant que vous ne les avez pas remplacés par vos vrais produits.
import { PRODUCTS } from '../src/js/lib/data.js';

const CATEGORY = { console: 'consoles', 'jeu-physique': 'jeux-physiques', 'jeu-numerique': 'jeux-numeriques', appareil: 'appareils' };
const q = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== ''));

const rows = PRODUCTS.map((p) => {
  const stock = typeof p.stock === 'number' ? p.stock : p.stock ? 5 : 0; // « true » = en stock (5 par défaut)
  const specs = p.type === 'console'
    ? clean({ generation: p.platform, model: p.variant })
    : clean({ platform: p.platform, brand: p.brand, ram: p.ram, storage: p.storage });
  return `  (${q(p.id.toUpperCase())}, ${q(p.id)}, ${q(p.name)}, ${q(p.description)}, ` +
    `(select id from public.categories where slug = ${q(CATEGORY[p.type])}), ${p.price}, ${stock}, ` +
    `${q(p.condition === 'Neuf' || !p.condition ? 'new' : 'used')}, ${q(JSON.stringify(specs))}::jsonb, ${p.demo !== false})`;
});

console.log(`-- Catalogue exporté depuis src/js/lib/data.js (${rows.length} produits).
insert into public.products (reference, slug, name, description, category_id, price, stock_quantity, condition, specifications, is_demo)
values
${rows.join(',\n')}
on conflict (slug) do nothing;`);
