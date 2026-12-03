// Vétérance, talents et pouvoirs actifs des tours (spec 026, lot 4). Que des données : la logique est dans src/sim/talents.js.

/** Toutes les 3 couronnes, une étoile : +5 % de dégâts, 5 étoiles au plus. */
export const VETERANCE = { couronnes: 3, bonus: 0.05, max: 5 };

/** Expérience (ennemis tués) à laquelle la tour gagne un point de talent ; un boss compte 10. */
export const SEUILS_TALENTS = [20, 60];
export const XP_BOSS = 10;

/**
 * Trois talents par sorte, deux à choisir. `effet` : `portee`, `degats`, `zone` (parts en plus), `cadence` (part en plus de tirs),
 * `perce`, `ralenti` (ajoutés), `durees` (part en plus sur les durées de ralenti et de gel), `sauts`, `doses` (ajoutés),
 * `dureePoison` (part en plus), `pv`, `dps` (part en plus pour les soldats), `retour` (secondes, remplace).
 */
export const TALENTS = {
  archers: [
    { id: 'portee', nom: 'Longue vue', description: 'Portée + 10 %.', effet: { portee: 0.1 } },
    { id: 'cadence', nom: 'Tir nourri', description: 'Cadence + 10 %.', effet: { cadence: 0.1 } },
    { id: 'pointes', nom: 'Pointes', description: 'Les flèches ignorent 20 % d’armure en plus.', effet: { perce: 0.2 } },
  ],
  canon: [
    { id: 'zone', nom: 'Gros calibre', description: 'Zone + 15 %.', effet: { zone: 0.15 } },
    { id: 'degats', nom: 'Obus lourds', description: 'Dégâts + 12 %.', effet: { degats: 0.12 } },
    { id: 'poudre', nom: 'Poudre fine', description: 'Cadence + 10 %.', effet: { cadence: 0.1 } },
  ],
  givre: [
    { id: 'ralenti', nom: 'Froid mordant', description: 'Ralentissement + 0,1.', effet: { ralenti: 0.1 } },
    { id: 'durees', nom: 'Gel tenace', description: 'Durées de ralentissement et de gel + 30 %.', effet: { durees: 0.3 } },
    { id: 'portee', nom: 'Souffle lointain', description: 'Portée + 10 %.', effet: { portee: 0.1 } },
  ],
  mage: [
    { id: 'degats', nom: 'Puissance', description: 'Dégâts + 12 %.', effet: { degats: 0.12 } },
    { id: 'portee', nom: 'Regard lointain', description: 'Portée + 10 %.', effet: { portee: 0.1 } },
    { id: 'concentration', nom: 'Concentration', description: 'Cadence + 10 %.', effet: { cadence: 0.1 } },
  ],
  baliste: [
    { id: 'degats', nom: 'Gros carreaux', description: 'Dégâts + 12 %.', effet: { degats: 0.12 } },
    { id: 'cadence', nom: 'Treuil rapide', description: 'Cadence + 10 %.', effet: { cadence: 0.1 } },
    { id: 'oeil', nom: 'Œil de lynx', description: 'Portée + 10 %.', effet: { portee: 0.1 } },
  ],
  tempete: [
    { id: 'saut', nom: 'Ricochet', description: 'Un saut de chaîne de plus.', effet: { sauts: 1 } },
    { id: 'degats', nom: 'Foudre vive', description: 'Dégâts + 12 %.', effet: { degats: 0.12 } },
    { id: 'portee', nom: 'Nuage large', description: 'Portée + 10 %.', effet: { portee: 0.1 } },
  ],
  poison: [
    { id: 'dose', nom: 'Dose de plus', description: 'Une dose de plus au plafond.', effet: { doses: 1 } },
    { id: 'duree', nom: 'Poison tenace', description: 'Durée du poison + 30 %.', effet: { dureePoison: 0.3 } },
    { id: 'portee', nom: 'Jet lointain', description: 'Portée + 10 %.', effet: { portee: 0.1 } },
  ],
  garnison: [
    { id: 'pv', nom: 'Soldats robustes', description: 'Soldats + 20 % de PV.', effet: { pv: 0.2 } },
    { id: 'retour', nom: 'Relève rapide', description: 'Retour en 8 s au lieu de 12.', effet: { retour: 8 } },
    { id: 'dps', nom: 'Soldats féroces', description: 'Soldats + 15 % de dégâts.', effet: { dps: 0.15 } },
  ],
};

/**
 * Pouvoir actif d'une tour de niveau 3 ou plus. `cible` : 'point' (case ou pixel choisi), 'portee' (point dans la portée), ou rien.
 * Les chiffres sont des multiples des dégâts de la tour.
 */
export const POUVOIRS_TOUR = {
  archers: { nom: 'Rafale', recharge: 40, duree: 4, facteur: 3, resume: 'Tire 3 fois plus vite pendant 4 s', description: 'La tour tire 3 fois plus vite pendant 4 secondes.' },
  canon: { nom: 'Salve', recharge: 45, obus: 3, cible: 'portee', resume: '3 obus sur un point choisi', description: 'Trois obus tombent autour d’un point choisi dans la portée de la tour.' },
  givre: { nom: 'Gel total', recharge: 60, duree: 2, resume: 'Gèle tout à sa portée 2 s', description: 'Gèle pendant 2 secondes tout ce qui est à portée (un boss est seulement ralenti de moitié).' },
  mage: { nom: 'Nova', recharge: 50, facteur: 2, resume: 'Dégâts × 2 sur tout ce qui est à portée', description: 'La tour frappe d’un coup tous les ennemis à sa portée, avec deux fois ses dégâts.' },
  baliste: { nom: 'Carreau royal', recharge: 50, facteur: 3, cible: 'point', resume: 'Un carreau × 3 qui traverse tout', description: 'Un énorme carreau (dégâts × 3) part vers le point choisi et traverse tout jusqu’au bord de la carte.' },
  tempete: { nom: 'Frappe d’éclair', recharge: 45, facteur: 4, resume: 'Éclair × 4 sur l’ennemi le plus coriace', description: 'Un éclair (dégâts × 4) frappe l’ennemi qui a le plus de PV à portée.' },
};
