// Spec 026, lot 4 : vétérance, talents, pouvoirs de tour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, combattre, activer, choisirTalent, ameliorer, statsEffectives, blesser, choisirCible } from '../src/sim/partie.js';
import { statsTour } from '../src/data/tours.js';
import { TALENTS, POUVOIRS_TOUR } from '../src/data/talents.js';
import { etoiles, pointsLibres } from '../src/sim/talents.js';

function arene() {
  const s = nouvellePartie('prairie', 'normal');
  s.or = 1e6;
  s.vague = 1; s.vivants[1] = 0; s.finies[1] = true; s.payees[1] = true; s.compte = 999;
  return s;
}
let id = 9000;
function ennemi(s, sorte, x, y, pv = 1e6) {
  const e = { id: id++, sorte, vague: 1, pv, pvMax: pv, mult: 1, d: 100, x, y, dx: 1, dy: 0, vol: sorte === 'bat',
    ralenti: 0, ralFacteur: 0, gel: 0, brule: null, soinT: 9, pas: 0 };
  s.ennemis.push(e); s.vivants[1]++;
  return e;
}
function tour(s, sorte, x, y, niveau = 2, variante = 'a') {
  const t = { id: id++, sorte, niveau, variante: niveau >= 2 ? variante : null, c: -5, r: -5, x, y, recharge: 0,
    ciblage: 'premier', degats: 0, abattus: 0, depense: 0, angle: 0, tir: 0, couronnes: 0 };
  s.tours.push(t);
  return t;
}
const tirs = (s, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) combattre(s); };

test('vétérance : une étoile par 3 couronnes, 5 au plus, +5 % de dégâts chacune', () => {
  const s = arene();
  const t = tour(s, 'mage', 200, 200);
  const base = statsEffectives(s, t);
  t.couronnes = 2; assert.equal(etoiles(t), 0);
  t.couronnes = 3; assert.equal(etoiles(t), 1);
  assert.ok(Math.abs(statsEffectives(s, t).degats - base.degats * 1.05) < 1e-9);
  t.couronnes = 99; assert.equal(etoiles(t), 5);
  assert.ok(Math.abs(statsEffectives(s, t).degats - base.degats * 1.25) < 1e-9);
});

test('vétérance : la brûlure du Mage et le poison sont aussi augmentés', () => {
  const s = arene();
  const m = tour(s, 'mage', 200, 200, 2, 'a');
  const p = tour(s, 'poison', 300, 200, 2, 'a');
  const mb = statsTour(m).brulure, pb = statsTour(p).poison;
  m.couronnes = p.couronnes = 6;
  if (mb) assert.ok(Math.abs(statsEffectives(s, m).brulure.dps - mb.dps * 1.1) < 1e-9);
  assert.ok(Math.abs(statsEffectives(s, p).poison.dps - pb.dps * 1.1) < 1e-9);
});

test('talents : points à 20 et 60 d’expérience, refus sans point ou déjà pris', () => {
  const s = arene();
  const t = tour(s, 'archers', 200, 200);
  assert.equal(choisirTalent(s, t.id, 'portee').raison, 'point');
  t.xp = 20;
  assert.equal(pointsLibres(t), 1);
  assert.equal(choisirTalent(s, t.id, 'portee').ok, true);
  assert.equal(choisirTalent(s, t.id, 'portee').raison, 'deja');
  assert.equal(choisirTalent(s, t.id, 'cadence').raison, 'point');
  t.xp = 60;
  assert.equal(choisirTalent(s, t.id, 'cadence').ok, true);
  assert.equal(choisirTalent(s, t.id, 'pointes').raison, 'point');
  assert.equal(choisirTalent(s, t.id, 'nimporte').raison, 'impossible');
});

test('talents : l’expérience vient des tués, un boss en vaut 10 ; Phare et Tour d’or n’ont pas de talent', () => {
  const s = arene();
  const t = tour(s, 'archers', 200, 200);
  blesser(s, ennemi(s, 'loup', 200, 100, 1), 5, 'physique', t);
  assert.equal(t.xp, 1);
  blesser(s, ennemi(s, 'ogre', 200, 100, 1), 5, 'physique', t);
  assert.equal(t.xp, 11);
  assert.ok(Object.keys(TALENTS).length >= 8);
  assert.equal(TALENTS.phare, undefined); assert.equal(TALENTS.tresor, undefined);
  const ph = tour(s, 'phare', 400, 200); ph.xp = 100;
  assert.equal(choisirTalent(s, ph.id, 'x').ok, false);
});

test('talents : « Portée + 10 % » fait viser à 1,08 × la portée d’origine', () => {
  const s = arene();
  const t = tour(s, 'archers', 200, 200, 0);
  const p0 = statsTour(t).portee;
  const e = ennemi(s, 'loup', 200 + p0 * 1.08, 200);
  assert.equal(choisirCible(s, t), null);
  t.xp = 20; choisirTalent(s, t.id, 'portee');
  assert.equal(choisirCible(s, t), e);
});

test('talents : chaque talent de chaque sorte change bien une caractéristique', () => {
  const s = arene();
  for (const [sorte, liste] of Object.entries(TALENTS)) {
    for (const tal of liste) {
      const t = tour(s, sorte, 200, 200, 2, 'a');
      const avant = JSON.stringify(statsEffectives(s, t));
      t.xp = 20; t.talents = [tal.id];
      assert.notEqual(JSON.stringify(statsEffectives(s, t)), avant, `${sorte}/${tal.id}`);
    }
  }
});

test('talents : gardés à l’amélioration', () => {
  const s = arene();
  const t = tour(s, 'mage', 200, 200, 1, null);
  t.xp = 20; t.talents = ['degats'];
  assert.equal(ameliorer(s, t.id, 'a').ok, true);
  assert.deepEqual(t.talents, ['degats']);
});

test('pouvoirs : refusés au niveau 1 ou 2 et en recharge', () => {
  const s = arene();
  const bas = tour(s, 'archers', 200, 200, 1, null);
  assert.equal(activer(s, bas.id).raison, 'niveau');
  const t = tour(s, 'archers', 300, 200);
  assert.equal(activer(s, t.id).ok, true);
  assert.equal(activer(s, t.id).raison, 'recharge');
  tirs(s, POUVOIRS_TOUR.archers.recharge + 0.1);
  assert.equal(activer(s, t.id).ok, true);
});

test('Rafale : tire trois fois plus vite pendant 4 s', () => {
  const tirsFaits = (rafale) => {
    const s = arene();
    const t = tour(s, 'archers', 200, 200, 2, 'a');
    ennemi(s, 'loup', 230, 200);
    if (rafale) activer(s, t.id);
    tirs(s, 3.9);
    return s.evenements.filter((v) => v.type === 'tir').length;
  };
  const sans = tirsFaits(false), avec = tirsFaits(true);
  assert.ok(avec >= sans * 2.3 && avec <= sans * 3.3, `${sans} -> ${avec}`);
});

test('Salve, Gel total, Nova, Carreau royal, Frappe d’éclair', () => {
  let s = arene();
  let t = tour(s, 'canon', 200, 200, 2, 'a');
  assert.equal(activer(s, t.id, 900, 600).raison, 'portee');
  const e1 = ennemi(s, 'loup', 260, 200, 1e6);
  assert.equal(activer(s, t.id, 260, 200).ok, true);
  assert.equal(s.projectiles.length, 3);
  tirs(s, 2);
  assert.ok(e1.pv < 1e6);

  s = arene(); t = tour(s, 'givre', 200, 200, 2, 'a');
  const g = ennemi(s, 'loup', 230, 200), loin = ennemi(s, 'loup', 900, 600);
  assert.equal(activer(s, t.id).ok, true);
  assert.ok(g.gel > 0 && !(loin.gel > 0));

  s = arene(); t = tour(s, 'mage', 200, 200, 2, 'a');
  const m = ennemi(s, 'loup', 230, 200), m2 = ennemi(s, 'loup', 200, 250);
  const dm = statsEffectives(s, t).degats;
  assert.equal(activer(s, t.id).ok, true);
  assert.ok(Math.abs((1e6 - m.pv) - dm * 2) < 1e-6 && m2.pv < 1e6);

  s = arene(); t = tour(s, 'baliste', 200, 200, 2, 'a');
  const l1 = ennemi(s, 'loup', 300, 200), l2 = ennemi(s, 'loup', 800, 200), hors = ennemi(s, 'loup', 500, 300);
  assert.equal(activer(s, t.id, 300, 200).ok, true);
  assert.ok(l1.pv < 1e6 && l2.pv < 1e6 && hors.pv === 1e6);

  s = arene(); t = tour(s, 'tempete', 200, 200, 2, 'a');
  assert.equal(activer(s, t.id).raison, 'cible');
  const faible = ennemi(s, 'loup', 230, 200, 100), fort = ennemi(s, 'loup', 240, 200, 5e5);
  assert.equal(activer(s, t.id).ok, true);
  assert.ok(fort.pv < 5e5 && faible.pv === 100);
});

test('les tours sans pouvoir : refus', () => {
  const s = arene();
  for (const sorte of ['poison', 'phare', 'garnison', 'tresor']) {
    const t = tour(s, sorte, 200, 200);
    assert.equal(activer(s, t.id).ok, false);
  }
});
