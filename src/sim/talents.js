// Vétérance et talents (spec 026, lot 4) : calcul pur sur une tour, sans dépendance au reste de la simulation.
import { VETERANCE, SEUILS_TALENTS, TALENTS } from '../data/talents.js';

export const etoiles = (t) => Math.min(VETERANCE.max, Math.floor((t.couronnes || 0) / VETERANCE.couronnes));
/** Couronnes manquantes pour la prochaine étoile, ou null au maximum. */
export const couronnesRestantes = (t) => (etoiles(t) >= VETERANCE.max ? null : VETERANCE.couronnes - ((t.couronnes || 0) % VETERANCE.couronnes));
export const aDesTalents = (sorte) => !!TALENTS[sorte];
export const pointsGagnes = (t) => SEUILS_TALENTS.filter((x) => (t.xp || 0) >= x).length;
export const pointsLibres = (t) => (aDesTalents(t.sorte) ? pointsGagnes(t) - (t.talents || []).length : 0);
/** Expérience manquante pour le prochain point, ou null s'il n'y en a plus à gagner. */
export const xpRestante = (t) => { const x = SEUILS_TALENTS.find((v) => (t.xp || 0) < v); return x === undefined ? null : x - (t.xp || 0); };

const fois = (n, f) => {   // dégâts × f partout où la tour fait des dégâts (tir, brûlure, poison, soldats)
  if (n.degats) n.degats *= f;
  if (n.brulure) n.brulure = { ...n.brulure, dps: n.brulure.dps * f };
  if (n.poison) n.poison = { ...n.poison, dps: n.poison.dps * f };
};

/** Caractéristiques `n` (copie) avec les étoiles et les talents de la tour `t`. */
export function appliquerTalents(n, t) {
  const pris = (t.talents || []).map((id) => (TALENTS[t.sorte] || []).find((x) => x.id === id)).filter(Boolean);
  const e = etoiles(t);
  if (!e && !pris.length) return n;
  const r = { ...n };
  if (e) {
    fois(r, 1 + e * VETERANCE.bonus);
    if (r.garnison) r.garnison = { ...r.garnison, dps: r.garnison.dps * (1 + e * VETERANCE.bonus) };
  }
  for (const { effet: f } of pris) {
    if (f.portee) r.portee *= 1 + f.portee;
    if (f.degats) fois(r, 1 + f.degats);
    if (f.zone && r.zone) r.zone *= 1 + f.zone;
    if (f.cadence) r.cadence /= 1 + f.cadence;
    if (f.perce) r.perce = Math.min(1, (r.perce || 0) + f.perce);
    if (f.ralenti && r.ralenti) r.ralenti += f.ralenti;
    if (f.durees) {
      if (r.duree) r.duree *= 1 + f.durees;
      if (r.gel) r.gel *= 1 + f.durees;
    }
    if (f.sauts && r.chaine) r.chaine = { ...r.chaine, nombre: r.chaine.nombre + f.sauts };
    if (f.doses && r.poison) r.poison = { ...r.poison, doses: r.poison.doses + f.doses };
    if (f.dureePoison && r.poison) r.poison = { ...r.poison, duree: r.poison.duree * (1 + f.dureePoison) };
    if (r.garnison) {
      if (f.pv) r.garnison = { ...r.garnison, pv: r.garnison.pv * (1 + f.pv) };
      if (f.dps) r.garnison = { ...r.garnison, dps: r.garnison.dps * (1 + f.dps) };
      if (f.retour) r.garnison = { ...r.garnison, retour: f.retour };
    }
  }
  return r;
}
