// Lecture du catalogue public dans Supabase (FACULTATIVE : le site fonctionne sans, voir « règle d'or » du cours).
// - Aucune bibliothèque : un simple fetch vers l'API REST de Supabase, avec la clé PUBLIABLE uniquement.
// - Délai limité (CONFIG.supabase.timeoutMs) : au-delà, le site garde son catalogue local.
// - Ordre de repli : Supabase -> dernier catalogue Supabase mémorisé dans ce navigateur -> catalogue local (null ici).
import { CONFIG } from './config.js';
import { buildCatalog } from './product.js';

const CACHE_KEY = 'pixelplay-remote-catalog-v1';

export const remoteEnabled = () => Boolean(CONFIG.supabase?.url && CONFIG.supabase?.publishableKey);
const base = () => CONFIG.supabase.url.replace(/\/+$/, '');
export const publicUrl = (path) => `${base()}/storage/v1/object/public/${CONFIG.supabase.bucket}/${String(path).split('/').map(encodeURIComponent).join('/')}`;

async function get(path) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), CONFIG.supabase.timeoutMs || 4000);
  try {
    // La clé publiable se place dans l'en-tête « apikey » uniquement (jamais dans Authorization).
    const r = await fetch(`${base()}/rest/v1/${path}`, { headers: { apikey: CONFIG.supabase.publishableKey, Accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) throw new Error(`Supabase a répondu ${r.status}`);
    return await r.json();
  } finally { clearTimeout(timer); }
}

function readCache() { try { const c = JSON.parse(localStorage.getItem(CACHE_KEY)); return Array.isArray(c?.products) && c.products.length ? c.products : null; } catch { return null; } }
function writeCache(products) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), products })); } catch { /* stockage plein ou bloqué : sans gravité */ } }

// Renvoie la liste de produits du site, ou null (= « utilisez le catalogue local »). Ne lève jamais d'erreur.
export async function loadRemoteCatalog() {
  if (!remoteEnabled()) return null;
  try {
    const [cats, rows] = await Promise.all([
      get('categories?select=id,name,slug'),
      get('products?select=*,product_images(storage_path,is_primary,display_order)&order=created_at.desc'),
    ]);
    if (!Array.isArray(cats) || !Array.isArray(rows) || !rows.length) return readCache(); // table encore vide : on garde le local (ou le dernier catalogue connu)
    // Identifiant public = slug (stable, lisible, identique à celui du catalogue local) ; is_demo -> demo.
    const products = buildCatalog(rows.map((r) => ({ ...r, id: r.slug, demo: r.is_demo })), cats, publicUrl);
    writeCache(products);
    return products;
  } catch (e) {
    console.warn('Supabase indisponible, catalogue local utilisé :', e?.message || e);
    return readCache();
  }
}
