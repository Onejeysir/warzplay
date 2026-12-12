// Logique serveur de la commande par e-mail (sans dépendance, testable) : contrôle de la requête, validation, envoi via Resend.
// Le serveur ne contient AUCUNE clé : RESEND_API_KEY, ORDER_TO_EMAIL et ORDER_FROM_EMAIL sont lues dans l'environnement (voir README).
import { CONFIG } from '../src/js/lib/config.js';
import { formatOrderEmail, newReference, sanitizeOrder } from '../src/js/lib/order.js';

const MAX_BODY = 20000; // octets : une commande de 30 lignes tient largement dedans
const WINDOW_MS = 10 * 60 * 1000, MAX_PER_WINDOW = 5; // 5 commandes par adresse IP et par tranche de 10 minutes (au mieux : mémoire d'une instance)
const hits = new Map();

export function tooMany(ip, now = Date.now()) {
  const list = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  list.push(now); hits.set(ip, list);
  if (hits.size > 500) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return list.length > MAX_PER_WINDOW;
}

const out = (status, json) => ({ status, json });
const sameOrigin = (h) => {
  const o = h.origin; if (!o) return true; // appel hors navigateur : le reste des contrôles s'applique quand même
  try { const host = new URL(o).host; return host === h.host || host === h['x-forwarded-host'] || (process.env.ORDER_ALLOWED_ORIGINS || '').split(',').map((x) => x.trim()).includes(o); } catch { return false; }
};

// req : { method, headers, body (objet ou texte), ip } ; deps : { env, fetch, now }
export async function handleOrder(req, deps = {}) {
  const env = deps.env || process.env, doFetch = deps.fetch || globalThis.fetch, h = req.headers || {};
  if (req.method !== 'POST') return out(405, { ok: false, error: 'method' });
  if (!sameOrigin(h)) return out(403, { ok: false, error: 'origin' });
  let body = req.body;
  if (typeof body === 'string') { if (body.length > MAX_BODY) return out(413, { ok: false, error: 'too_large' }); try { body = JSON.parse(body); } catch { return out(400, { ok: false, error: 'json' }); } }
  else if (JSON.stringify(body ?? null).length > MAX_BODY) return out(413, { ok: false, error: 'too_large' });
  const r = sanitizeOrder(body);
  if (r.errors) return out(400, { ok: false, error: 'invalid', fields: r.errors });
  if (!env.RESEND_API_KEY) return out(503, { ok: false, error: 'not_configured' });
  if (tooMany(req.ip || 'inconnu', deps.now)) return out(429, { ok: false, error: 'rate_limited' });

  const reference = newReference(), mail = formatOrderEmail(r.order, reference);
  let res;
  try {
    res = await doFetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.ORDER_FROM_EMAIL || 'PIXEL PLAY <onboarding@resend.dev>', to: [env.ORDER_TO_EMAIL || CONFIG.email], subject: mail.subject, text: mail.text, html: mail.html }),
      signal: AbortSignal.timeout?.(12000),
    });
  } catch { return out(502, { ok: false, error: 'send_failed' }); }
  if (!res.ok) { console.error('Resend a refusé l\'envoi, statut', res.status); return out(502, { ok: false, error: 'send_failed' }); } // aucun détail ni donnée client dans les journaux
  return out(200, { ok: true, reference });
}
