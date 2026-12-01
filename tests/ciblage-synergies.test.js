// Spec 026, lot 1 : ciblage plus fin et synergies (Fracas, Surcharge, Flèches enchantées).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, combattre, choisirCible, cibler, statsEffectives } from '../src/sim/partie.js';
import { CIBLAGES } from '../src/data/tours.js';

function arene() {
  const s = nouvellePartie('prairie');
  s.or = 1e6;
  s.vague = 1; s.vivants[1] = 0; s.finies[1] = true; s.payees[1] = true; s.compte = 999;
  return s;
}
let id = 5000;
function ennemi(s, sorte, x, y, pv = 500, d = 100) {
  const e = { id: id++, sorte, vague: 1, pv, pvMax: pv, mult: 1, d, x, y, dx: 1, dy: 0, vol: sorte === 'bat',
    invisible: sorte === 'spectre' ? { toutes: 5, duree: 2 } : undefined,
    ralenti: 0, ralFacteur: 0, gel: 0, brule: null, soinT: 9, pas: 0 };
  s.ennemis.push(e); s.vivants[1]++;
  return e;
}
function tour(s, sorte, x, y, variante, ciblage = 'premier') {
  const t = { id: id++, sorte, niveau: variante ? 2 : 0, variante: variante || null, c: -5, r: -5, x, y, recharge: 0,
    ciblage, degats: 0, abattus: 0, depense: 0, angle: 0, tir: 0 };
  s.tours.push(t);
  return t;
}
const tirs = (s, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) combattre(s); };

test('huit modes de ciblage ; cibler accepte les nouveaux et refuse un inconnu', () => {
  assert.deepEqual(Object.keys(CIBLAGES), ['premier', 'dernier', 'fort', 'proche', 'volants', 'soigneurs', 'faible', 'invisibles']);
  const s = arene(); const t = tour(s, 'archers', 400, 300);
  for (const m of Object.keys(CIBLAGES)) assert.ok(cibler(s, t.id, m).ok);
  assert.equal(cibler(s, t.id, 'nimporte').ok, false);
});

test('critère 1 : Moins de PV, Volants d’abord, Soigneurs d’abord', () => {
  const s = arene();
  const t = tour(s, 'archers', 400, 300);
  const g1 = ennemi(s, 'gob', 380, 300, 90, 200);
  const g2 = ennemi(s, 'gob', 420, 300, 20, 100);
  t.ciblage = 'faible'; assert.equal(choisirCible(s, t), g2);
  t.ciblage = 'premier'; assert.equal(choisirCible(s, t), g1);
  const bat = ennemi(s, 'bat', 400, 340, 26, 10);
  t.ciblage = 'volants'; assert.equal(choisirCible(s, t), bat);
  s.ennemis = s.ennemis.filter((e) => e !== bat);
  t.ciblage = 'volants'; assert.equal(choisirCible(s, t), g1, 'sans volant : comme Premier');
  const cham = ennemi(s, 'cham', 400, 260, 65, 5);
  t.ciblage = 'soigneurs'; assert.equal(choisirCible(s, t), cham);
});

test('Spectres d’abord : le Mage vise le spectre avant un gobelin plus avancé', () => {
  const s = arene();
  const t = tour(s, 'mage', 400, 300, 'a');
  ennemi(s, 'gob', 380, 300, 90, 300);
  const sp = ennemi(s, 'spectre', 420, 300, 60, 50);
  t.ciblage = 'invisibles'; assert.equal(choisirCible(s, t), sp);
});

test('critère 3 : Fracas, un obus de Canon fait le double à un ennemi gelé', () => {
  const mesure = (gel) => {
    const s = arene(); tour(s, 'canon', 400, 300);
    const e = ennemi(s, 'gob', 440, 300, 5000); e.gel = gel;
    tirs(s, 3);
    return 5000 - e.pv;
  };
  const libre = mesure(0), gele = mesure(10);
  assert.ok(libre > 0);
  assert.ok(Math.abs(gele - 2 * libre) < 1e-6, `${gele} vs ${libre}`);
});

test('critère 4 : Surcharge, l’éclair fait exploser un ennemi en feu, une seule fois', () => {
  const s = arene(); const t = tour(s, 'tempete', 400, 300, 'a');
  const feu = ennemi(s, 'gob', 440, 300, 5000);
  const voisin = ennemi(s, 'orc', 470, 300, 5000);
  feu.brule = { dps: 0, t: 5, tour: t.id, propage: 0, explose: null };
  combattre(s);
  assert.equal(feu.brule, null, 'la brûlure s’éteint');
  assert.ok(s.evenements.some((e) => e.type === 'surcharge'));
  const apres1 = 5000 - voisin.pv;
  assert.ok(apres1 > 0);
  // Second éclair : plus de brûlure, pas de nouvelle explosion.
  const n = s.evenements.filter((e) => e.type === 'surcharge').length;
  t.recharge = 0; combattre(s);
  assert.equal(s.evenements.filter((e) => e.type === 'surcharge').length, n);
});

test('critère 5 : Flèches enchantées à 2 cases d’un Mage, pas à 3', () => {
  const mesure = (dx) => {
    const s = arene(); tour(s, 'archers', 400, 300);
    if (dx !== null) tour(s, 'mage', 400 + dx, 300);
    const o = ennemi(s, 'orc', 400, 340, 5000);
    const a = s.tours[0];
    return { perce: statsEffectives(s, a).perce || 0, o, s };
  };
  assert.equal(mesure(null).perce, 0);
  assert.equal(mesure(80).perce, 0.5);
  assert.equal(mesure(120).perce, 0);
  const degats = (dx) => { const m = mesure(dx); m.s.tours = m.s.tours.filter((t) => t.sorte === 'archers'); if (dx !== null) m.s.tours.push({ ...mageFictif(m.s, dx) }); tirs(m.s, 3); return 5000 - m.o.pv; };
  function mageFictif(s, dx) { return { id: id++, sorte: 'mage', niveau: 0, variante: null, c: -5, r: -5, x: 400 + dx, y: 300, recharge: 1e9, ciblage: 'premier', degats: 0, abattus: 0, depense: 0, angle: 0, tir: 0 }; }
  const seul = degats(null), pres = degats(80), loin = degats(120);
  assert.ok(pres > seul * 1.3, `${pres} > ${seul}`);
  assert.equal(loin, seul);
});
