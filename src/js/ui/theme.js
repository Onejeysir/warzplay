// Thème clair / sombre : choix mémorisé dans localStorage ; à la première visite, thème du système.
// La classe de départ est posée par le petit script de <head> (src/pages/partials/head.html) avant l'affichage.
import { DARK, FIXED } from '../lib/palette.js';

export const THEME_KEY = 'pixelplay-theme';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const currentTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
const saved = () => { try { const v = localStorage.getItem(THEME_KEY); return v === 'light' || v === 'dark' ? v : null; } catch { return null; } };

function paint(t) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? DARK.surface : FIXED.violet);
  syncThemeButtons(t);
}

// Libellé des boutons de thème (à rappeler quand une page construit ses boutons après coup, comme l'administration).
export function syncThemeButtons(t = currentTheme()) {
  document.querySelectorAll('.theme-btn').forEach((b) => b.setAttribute('aria-label', t === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'));
}

export function setTheme(t, { persist = true } = {}) {
  const root = document.documentElement;
  if (!reduced()) { root.classList.add('theme-anim'); setTimeout(() => root.classList.remove('theme-anim'), 350); }
  paint(t);
  if (persist) { try { localStorage.setItem(THEME_KEY, t); } catch { /* stockage indisponible : le choix vaut pour cette page seulement */ } }
  document.dispatchEvent(new CustomEvent('themechange', { detail: t }));
}

export function initTheme() {
  paint(currentTheme());
  document.addEventListener('click', (e) => { if (e.target.closest('.theme-btn')) setTheme(currentTheme() === 'dark' ? 'light' : 'dark'); });
  // Sans choix enregistré, on suit le thème du système, y compris s'il change pendant la visite.
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (m) => { if (!saved()) setTheme(m.matches ? 'dark' : 'light', { persist: false }); });
  // Un choix fait dans un autre onglet s'applique ici aussi.
  addEventListener('storage', (e) => { if (e.key === THEME_KEY && (e.newValue === 'light' || e.newValue === 'dark')) paint(e.newValue); });
}
