import { CONFIG } from './config.js';

// Lien de recherche cartographique de l'adresse de la boutique (aucune coordonnée GPS inventée).
export const mapUrl = () => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(CONFIG.mapQuery);
