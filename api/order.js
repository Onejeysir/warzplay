// Fonction serverless Vercel : POST /api/order. Toute la logique est dans server/order-handler.js.
import { handleOrder } from '../server/order-handler.js';

export default async function handler(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const { status, json } = await handleOrder({ method: req.method, headers: req.headers, body: req.body, ip });
  res.setHeader('Cache-Control', 'no-store');
  if (status === 405) res.setHeader('Allow', 'POST');
  res.status(status).json(json);
}
