// Sauvegarde de la progression dans le navigateur (localStorage). Tout est entouré de try/catch : si le
// navigateur refuse, le jeu marche quand même, sans mémoire.
import { relire } from '../sim/progression.js';

const CLE = 'tours-du-royaume';

export function charger() {
  try { return relire(JSON.parse(localStorage.getItem(CLE) || 'null')); } catch { return relire(null); }
}

export function enregistrer(p) {
  try { localStorage.setItem(CLE, JSON.stringify(p)); return true; } catch { return false; }
}

export function effacer() {
  try { localStorage.removeItem(CLE); } catch { /* rien à faire */ }
}

// Réglages de difficulté essayés depuis admin.html (spec 025) : à part de la progression.
const CLE_REGLAGES = 'tours-du-royaume-reglages';

export function chargerReglages() {
  try { return JSON.parse(localStorage.getItem(CLE_REGLAGES) || 'null'); } catch { return null; }
}

export function enregistrerReglages(r) {
  try { localStorage.setItem(CLE_REGLAGES, JSON.stringify(r)); return true; } catch { return false; }
}

export function effacerReglages() {
  try { localStorage.removeItem(CLE_REGLAGES); } catch { /* rien à faire */ }
}
