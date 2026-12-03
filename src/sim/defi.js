// Défi de la semaine (spec 026, lot 6) : tout se déduit du numéro de semaine, aucun serveur ne le choisit. Pur :
// la date du jour est donnée par l'interface.
import { DEFI } from '../data/defis.js';
import { TOURS, ORDRE_TOURS } from '../data/tours.js';
import { ORDRE_MUTATEURS, filtrerMutateurs } from '../data/mutateurs.js';
import { genererCarte } from './generateur.js';
import { nouvellePartie, scoreInfini } from './partie.js';
import { hasard } from './hasard.js';

const JOUR = 864e5;
export const FORME_SEMAINE = /^[0-9]{4}-S(0[1-9]|[1-4][0-9]|5[0-3])$/;

/** Semaine ISO (« 2026-S49 ») d'une date donnée par année, mois (1 à 12) et jour. */
export function semaineISO(annee, mois, jour) {
  const t = Date.UTC(annee, mois - 1, jour);
  const jeudi = t + (3 - ((new Date(t).getUTCDay() + 6) % 7)) * JOUR;   // le jeudi dit à quelle année appartient la semaine
  const a = new Date(jeudi).getUTCFullYear();
  const n = 1 + Math.floor((jeudi - Date.UTC(a, 0, 1)) / (7 * JOUR));
  return `${a}-S${String(n).padStart(2, '0')}`;
}

/** Numéro de la semaine compté en continu : deux semaines voisines se suivent, même au changement d'année. */
function rangSemaine(semaine) {
  const a = Number(semaine.slice(0, 4)), n = Number(semaine.slice(6));
  const quatre = Date.UTC(a, 0, 4);   // le 4 janvier est toujours en semaine 1
  const lundi1 = quatre - ((new Date(quatre).getUTCDay() + 6) % 7) * JOUR;
  return Math.round((lundi1 + (n - 1) * 7 * JOUR) / (7 * JOUR));
}

function tirer(h, liste) {
  return liste.splice(Math.floor(h() * liste.length), 1)[0];
}

/** { semaine, theme, graine, difficulte, mutateurs, tours, carte } : le même pour tout le monde. */
export function defiDeLaSemaine(semaine) {
  if (!FORME_SEMAINE.test(semaine)) throw new Error('Semaine inconnue : ' + semaine);
  const rang = rangSemaine(semaine);
  const graine = 1 + ((rang * 7919) % 99999);
  const theme = DEFI.themes[rang % DEFI.themes.length];
  const h = hasard(graine ^ 0x5eed);
  const reste = [...ORDRE_MUTATEURS], mutateurs = [tirer(h, reste)];
  if (h() < 0.5) {
    const possibles = reste.filter((m) => !DEFI.incompatibles.some((p) => p.includes(m) && p.includes(mutateurs[0])));
    mutateurs.push(tirer(h, possibles));
  }
  const nb = h() < 0.5 ? 2 : 3;
  const tours = [tirer(h, [...DEFI.piliers])];
  const autres = ORDRE_TOURS.filter((t) => TOURS[t] && !tours.includes(t) && !(mutateurs.includes('budget') && DEFI.sansBudget.includes(t)));
  while (tours.length < nb) tours.push(tirer(h, autres));
  const numero = Number(semaine.slice(6));
  const carte = { ...genererCarte(graine, theme, DEFI.vagues), nom: `Défi de la semaine ${numero}`, defi: semaine };
  return {
    semaine, theme, graine, difficulte: DEFI.difficulte,
    mutateurs: filtrerMutateurs(mutateurs), tours: ORDRE_TOURS.filter((t) => tours.includes(t)), carte,
  };
}

/** La partie d'un défi : carte, difficulté, mutateurs et tours permises de la semaine. */
export function nouvellePartieDefi(semaine) {
  const d = defiDeLaSemaine(semaine);
  const s = nouvellePartie(d.carte, d.difficulte, { mutateurs: d.mutateurs, tours: d.tours });
  s.defi = semaine;
  return s;
}

/** Score d'un défi fini : vagues repoussées × 100 + vies restantes (une victoire vaut donc au moins 2 001). */
export const scoreDefi = (s) => (s.defi && s.fin ? scoreInfini(s) * DEFI.pointsParVague + Math.max(0, s.vies) : 0);   // le serveur ne prend que ces formes (hall.py)
