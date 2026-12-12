// Graphiques SVG sans bibliothèque : courbe, barres, anneau, mini-courbe.
// Les graphiques se redessinent à la largeur réelle de leur conteneur (aucun texte déformé, lisibles dès 320 px)
// et suivent le thème clair / sombre (couleurs = classes Tailwind sur des variables CSS).
import { esc } from '../ui/html.js';

const H = 224;
const trim = (n) => String(n).replace(/\.0$/, '').replace('.', ',');
export const compact = (n) => (n >= 1e6 ? `${trim((n / 1e6).toFixed(1))} M` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n));
export const nf = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/[  ]/g, ' ');
export const niceMax = (v) => { if (v <= 0) return 5; const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

// Cadre commun : zone de lecture (survol / toucher) + zone de dessin remplie par mountChart().
export const chartFrame = (id, label) => `<figure class="m-0" data-chart="${esc(id)}"><p class="mb-2 min-h-[1.5rem] text-sm font-semibold" data-readout aria-live="off"></p><div class="w-full" data-plot style="height:${H}px" role="img" aria-label="${esc(label)}"></div><div class="sr" data-table></div></figure>`;

// Remplit le cadre et le redessine quand sa largeur change. draw(largeur) → { svg, summary, hover?, table? }
export function mountChart(host, draw) {
  const plot = host.querySelector('[data-plot]'), readout = host.querySelector('[data-readout]'), tbl = host.querySelector('[data-table]');
  let st = null, last = 0;
  const reset = () => { readout.textContent = st.summary; plot.querySelector('[data-mark]')?.setAttribute('opacity', '0'); };
  const paint = () => {
    const w = Math.floor(plot.clientWidth);
    if (!w || w === last) return;
    last = w; st = draw(w); plot.innerHTML = st.svg; if (tbl) tbl.innerHTML = st.table || ''; reset();
  };
  const mark = (clientX) => {
    if (!st?.hover) return;
    const i = st.hover.index(clientX - plot.getBoundingClientRect().left); if (i == null) return;
    readout.textContent = st.hover.text(i);
    const m = plot.querySelector('[data-mark]'); if (!m) return;
    m.setAttribute('opacity', '1'); m.setAttribute('transform', `translate(${st.hover.x(i)} 0)`);
    const dot = m.querySelector('circle'); if (dot) dot.setAttribute('cy', st.hover.y(i));
  };
  plot.addEventListener('pointermove', (e) => mark(e.clientX));
  plot.addEventListener('pointerdown', (e) => mark(e.clientX));
  plot.addEventListener('pointerleave', () => st && reset());
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (plot.isConnected) paint(); }).observe(plot); else paint();
  paint();
}

const axes = (w, pad, max, fmt, ticks = 5) => {
  let g = '';
  for (let i = 0; i <= ticks; i++) {
    const y = pad.t + (H - pad.t - pad.b) * (1 - i / ticks);
    g += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y}" y2="${y}" class="stroke-line" stroke-width="1"/><text x="${pad.l - 8}" y="${y + 4}" text-anchor="end" class="fill-mute" font-size="11">${esc(fmt((max * i) / ticks))}</text>`;
  }
  return g;
};
const xLabels = (w, pad, labels, xs, slot) => {
  const every = Math.max(1, Math.ceil(46 / Math.max(slot, 1)));
  return labels.map((l, i) => (i % every === 0 ? `<text x="${xs[i]}" y="${H - 6}" text-anchor="middle" class="fill-mute" font-size="11">${esc(l)}</text>` : '')).join('');
};
const table = (caption, labels, values, fmt) => `<table><caption>${esc(caption)}</caption><thead><tr><th>Période</th><th>Valeur</th></tr></thead><tbody>${labels.map((l, i) => `<tr><td>${esc(l)}</td><td>${esc(fmt(values[i]))}</td></tr>`).join('')}</tbody></table>`;

// Courbe avec aire. opts : { labels, values, fmt, unit, caption }
export function lineChart(w, { labels, values, fmt = nf, caption = '', summary = '' }) {
  const pad = { l: w < 420 ? 36 : 46, r: 14, t: 12, b: 26 }, max = niceMax(Math.max(...values)), n = values.length;
  const iw = w - pad.l - pad.r, ih = H - pad.t - pad.b, step = iw / Math.max(1, n - 1);
  const xs = values.map((_, i) => pad.l + i * step), ys = values.map((v) => pad.t + ih * (1 - v / max));
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join('');
  const area = `${line}L${xs[n - 1].toFixed(1)} ${pad.t + ih}L${xs[0].toFixed(1)} ${pad.t + ih}Z`;
  const svg = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true" class="block touch-pan-y select-none">${axes(w, pad, max, (v) => compact(Math.round(v)))}
    <path d="${area}" class="fill-violet/10"/><path d="${line}" fill="none" class="stroke-violet" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${xLabels(w, pad, labels, xs, step)}
    <g data-mark opacity="0"><line y1="${pad.t}" y2="${pad.t + ih}" class="stroke-edge" stroke-dasharray="3 3"/><circle r="5" class="fill-surface stroke-violet" stroke-width="2.5" cy="0"/></g></svg>`;
  return {
    svg, summary, table: table(caption, labels, values, fmt),
    hover: { index: (px) => Math.min(n - 1, Math.max(0, Math.round((px - pad.l) / step))), x: (i) => xs[i], y: (i) => ys[i], text: (i) => `${labels[i]} : ${fmt(values[i])}` },
  };
}

// Barres verticales.
export function barChart(w, { labels, values, fmt = nf, caption = '', summary = '' }) {
  const pad = { l: w < 420 ? 36 : 46, r: 8, t: 12, b: 26 }, max = niceMax(Math.max(...values)), n = values.length;
  const iw = w - pad.l - pad.r, ih = H - pad.t - pad.b, slot = iw / n, bw = Math.max(6, Math.min(36, slot * 0.62));
  const xs = values.map((_, i) => pad.l + slot * i + slot / 2);
  const bars = values.map((v, i) => { const h = Math.max(1, (v / max) * ih); return `<rect x="${(xs[i] - bw / 2).toFixed(1)}" y="${(pad.t + ih - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" class="fill-violet"/>`; }).join('');
  const svg = `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" aria-hidden="true" class="block touch-pan-y select-none">${axes(w, pad, max, (v) => compact(Math.round(v)))}${bars}${xLabels(w, pad, labels, xs, slot)}
    <g data-mark opacity="0"><line y1="${pad.t}" y2="${pad.t + ih}" class="stroke-violet-deep" stroke-width="2" stroke-dasharray="3 3"/></g></svg>`;
  return {
    svg, summary, table: table(caption, labels, values, fmt),
    hover: { index: (px) => Math.min(n - 1, Math.max(0, Math.floor((px - pad.l) / slot))), x: (i) => xs[i], y: () => 0, text: (i) => `${labels[i]} : ${fmt(values[i])}` },
  };
}

// Anneau : parts = [{ label, n, cls }] (cls = classe stroke-*). La légende est écrite à côté, en HTML.
export function donut(parts, size = 132) {
  const total = parts.reduce((n, p) => n + p.n, 0) || 1, R = 38, C = 2 * Math.PI * R;
  let off = 0;
  const arcs = parts.filter((p) => p.n).map((p) => { const len = (p.n / total) * C, a = `<circle cx="50" cy="50" r="${R}" fill="none" class="${p.cls}" stroke-width="14" stroke-dasharray="${Math.max(0, len - 1.5).toFixed(2)} ${(C - len + 1.5).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 50 50)"/>`; off += len; return a; }).join('');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true" class="flex-none"><circle cx="50" cy="50" r="${R}" fill="none" class="stroke-line" stroke-width="14"/>${arcs}<text x="50" y="49" text-anchor="middle" class="fill-ink" font-size="17" font-weight="800">${total}</text><text x="50" y="62" text-anchor="middle" class="fill-mute" font-size="8">commandes</text></svg>`;
}

// Mini-courbe d'un indicateur (80 × 28), purement décorative : la valeur est écrite à côté.
export function spark(values, w = 84, h = 30) {
  const max = Math.max(...values), min = Math.min(...values), span = max - min || 1, step = w / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`).join('');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" class="flex-none"><path d="${pts}" fill="none" class="stroke-violet" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
