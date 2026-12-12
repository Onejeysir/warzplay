// ★ PALETTE UNIQUE du site (thème clair + thème sombre). Modifiez les couleurs ici, puis `npm run build`.
// Tailwind (tailwind.config.js) et les illustrations (src/js/ui/art.js) lisent ce fichier.

// Couleurs qui changent selon le thème (valeurs hexadécimales).
export const LIGHT = {
  ink: '#26242E', // texte principal
  surface: '#FFFFFF', // fond des pages, en-tête, champs
  mist: '#F6F6F8', // fond des cartes et séparations
  line: '#E4E2EA', // filets et bordures
  edge: '#8E8A9E', // bordure des champs (contraste >= 3:1)
  mute: '#666473', // texte secondaire
  lav: '#F3EFFE', soft: '#E4DBFD', mid: '#C4B5FD', // lavande : fonds de sections, survols, accents
  deep: '#5A2FD0', // violet des liens et textes sur fond clair
  vdark: '#2E1766', // texte posé sur la lavande
  okFg: '#17703A', okBg: '#E8F5EC', warnFg: '#8A4A00', warnBg: '#FFF4E5', warnNote: '#FFF9ED', badFg: '#B3261E', badBg: '#FDECEA',
  toast: '#26242E', toastFg: '#FFFFFF', side: '#26242E', // notification et menu d'administration
};
export const DARK = {
  ink: '#ECEAF4', surface: '#14121C', mist: '#1B1827', line: '#2F2B44', edge: '#6E6987', mute: '#A7A3B8',
  lav: '#211C38', soft: '#2D2650', mid: '#4B3F82', deep: '#B7A5FF', vdark: '#DCD3FF',
  okFg: '#5CD38D', okBg: '#12301F', warnFg: '#F0B35B', warnBg: '#352711', warnNote: '#2E230F', badFg: '#FF8F86', badBg: '#3A1613',
  toast: '#ECEAF4', toastFg: '#14121C', side: '#0F0D16',
};
// Couleurs identiques dans les deux thèmes.
export const FIXED = {
  violet: '#6C3BEA', // violet de la marque : boutons, bandeau d'accueil, éléments actifs (texte WhiteSmoke dessus, contraste 5,6:1)
  hover: '#5A2FD0', // survol des boutons
  smoke: '#F5F5F5', // WhiteSmoke : texte posé sur le violet
  tile: '#F3EFFE', // fond clair des vignettes produits (les photos et illustrations restent sur fond clair, même en mode sombre)
  wa: '#25D366', waHover: '#1FBD5B', // vert WhatsApp : réservé aux éléments WhatsApp
  fog: '#D5D2E0', fog2: '#B9B6C4', // textes sur fond sombre
};
// Variables CSS « R G B » (utilisées par Tailwind avec la transparence : rgb(var(--c-ink) / .5)).
export const cssVars = (set) => Object.fromEntries(Object.entries(set).map(([k, h]) => [`--c-${k}`, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ')]));
