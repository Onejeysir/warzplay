import plugin from 'tailwindcss/plugin';
import { DARK, FIXED, LIGHT, cssVars } from './src/js/lib/palette.js';

const v = (n) => `rgb(var(--c-${n}) / <alpha-value>)`; // couleur qui suit le thème (clair / sombre)

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/pages/**/*.html', './src/js/**/*.js'],
  theme: {
    extend: {
      // ★ COULEURS : modifiez uniquement src/js/lib/palette.js, puis `npm run build`.
      colors: {
        ink: v('ink'), surface: v('surface'), mist: v('mist'), line: v('line'), edge: v('edge'), mute: v('mute'),
        smoke: FIXED.smoke, fog: FIXED.fog, fog2: FIXED.fog2, tile: FIXED.tile, white: '#FFFFFF',
        violet: { DEFAULT: FIXED.violet, hover: FIXED.hover, deep: v('deep'), dark: v('vdark'), lav: v('lav'), soft: v('soft'), mid: v('mid') },
        wa: { DEFAULT: FIXED.wa, hover: FIXED.waHover },
        ok: { DEFAULT: v('okFg'), bg: v('okBg') },
        warn: { DEFAULT: v('warnFg'), bg: v('warnBg'), note: v('warnNote') },
        bad: { DEFAULT: v('badFg'), bg: v('badBg') },
        side: v('side'), toast: v('toast'), 'toast-fg': v('toastFg'),
      },
      fontFamily: {
        display: ['"Barlow Condensed"', '"Arial Narrow"', 'Arial', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'Arial', 'sans-serif'],
      },
      maxWidth: { page: '1200px' },
      boxShadow: { // ombres légères des boutons
        btn: '0 6px 14px -6px rgba(108,59,234,.5)', btnh: '0 10px 20px -8px rgba(108,59,234,.55)',
        wa: '0 6px 14px -6px rgba(37,211,102,.65)', wah: '0 10px 20px -8px rgba(37,211,102,.7)',
        soft: '0 4px 14px -4px rgba(38,36,46,.25)',
      },
    },
  },
  plugins: [
    // Variables de couleur : thème clair par défaut, thème sombre quand <html data-theme="dark">.
    plugin(({ addBase }) => addBase({ ':root': { ...cssVars(LIGHT), colorScheme: 'light' }, 'html[data-theme="dark"]': { ...cssVars(DARK), colorScheme: 'dark' } })),
  ],
};
