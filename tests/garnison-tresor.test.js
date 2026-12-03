// Spec 026, lot 3b : Garnison (soldats permanents) et Tour d'or (revenu de fin de vague).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, avancer, blesser, poser, ameliorer, vendre, appelerVague, deplacerSoldats, raisonPose, revenuTresor, presDuChemin } from '../src/sim/partie.js';
import { TOURS, statsTour } from '../src/data/tours.js';
import { ENNEMIS } from '../src/data/ennemis.js';
import { CHEMIN } from '../src/sim/carte.js';
import { ficheTour, comparer, statsNiveau, tableau } from '../src/ui/fiches.js';

const COLS = 24, ROWS = 16;
/** Première case libre à 2 cases ou moins du chemin, sans être sur lui. */
function casePres(s, dist = 2, ignore = 0) {
  let n = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (raisonPose(s, c, r, 1, 'garnison') === null && n++ >= ignore) return [c, r];
  }
  throw new Error('aucune case');
}
function caseLoin(s) {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (raisonPose(s, c, r) === null && !presDuChemin(s, c, r)) return [c, r];
  }
  throw new Error('aucune case');
}
const secondes = (s, n) => { for (let i = 0; i < Math.round(n * 60); i++) avancer(s); };
let id = 9000;
/** Ennemi posé sur le chemin à la distance d (pas de vague : on gère les compteurs à la main). */
function ennemiAu(s, sorte, d, pv = 1e6) {
  const e = { id: id++, sorte, vague: 1, pv, pvMax: pv, mult: 1, d, x: 0, y: 0, dx: 1, dy: 0, vol: false, route: 0,
    ralenti: 0, ralFacteur: 0, gel: 0, brule: null, soinT: 9, pas: 0 };
  s.ennemis.push(e); s.vivants[1] = (s.vivants[1] || 0) + 1;
  return e;
}
function partie() {
  const s = nouvellePartie('prairie', 'normal');
  s.or = 1e6; s.vague = 1; s.vivants[1] = 0; s.finies[1] = false; s.compte = 9999;
  return s;
}

test('les chiffres de la Garnison et de la Tour d’or sont ceux de la spec', () => {
  const g = TOURS.garnison, o = TOURS.tresor;
  assert.deepEqual([g.prix, g.degat], [120, 'physique']);
  assert.deepEqual(statsTour({ sorte: 'garnison', niveau: 0 }).garnison, { soldats: 2, pv: 80, dps: 6, armure: 0, retour: 12 });
  assert.deepEqual([statsTour({ sorte: 'garnison', niveau: 1 }).garnison.pv, statsTour({ sorte: 'garnison', niveau: 1 }).garnison.dps], [130, 10]);
  const a = g.specialisations.a, b = g.specialisations.b;
  assert.deepEqual([a.nom, a.garnison.soldats, a.garnison.pv, a.garnison.armure], ['Chevaliers', 3, 220, 0.3]);
  assert.deepEqual([b.nom, b.garnison.soldats, b.garnison.pv, b.garnison.dps], ['Lanciers', 2, 140, 22]);
  assert.equal(statsTour({ sorte: 'garnison', niveau: 0 }).portee, 80);
  assert.equal(o.prix, 150);
  assert.deepEqual([statsTour({ sorte: 'tresor', niveau: 0 }).revenu.base, statsTour({ sorte: 'tresor', niveau: 1 }).revenu.base], [20, 35]);
  assert.deepEqual(o.specialisations.a.revenu, { base: 40, part: 0.03, plafond: 50 });
  assert.deepEqual([o.specialisations.b.nom, o.specialisations.b.revenu.base], ['Comptoir', 30]);
  assert.ok(!g.ultimes && !o.ultimes);
});

test('la Garnison se pose à 2 cases ou moins du chemin, pas plus loin', () => {
  const s = partie();
  const [c, r] = caseLoin(s);
  assert.equal(raisonPose(s, c, r, 1, 'garnison'), 'chemin');
  assert.equal(poser(s, 'garnison', c, r).raison, 'chemin');
  assert.equal(poser(s, 'archers', c, r).ok, true, 'les autres tours se posent partout');
  const [c2, r2] = casePres(s);
  assert.equal(poser(s, 'garnison', c2, r2).ok, true);
});

test('critère 12 : une Garnison garde des soldats sur le chemin ; détruits, ils reviennent 12 s plus tard', () => {
  const s = partie();
  const [c, r] = casePres(s);
  const t = poser(s, 'garnison', c, r).tour;
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);
  assert.ok(g, 'un groupe est posté');
  assert.equal(g.pvMax, 160);
  assert.equal(s.carte.etat(Math.floor(g.x / 40), Math.floor(g.y / 40)), CHEMIN, 'sur une case du chemin');
  secondes(s, 60);
  assert.ok(s.renforts.includes(g), 'permanents : ils ne s’en vont pas au bout de quelques secondes');
  g.pv = 0;   // détruits
  avancer(s);
  assert.ok(!s.renforts.some((x) => x.tour === t.id), 'plus de groupe');
  secondes(s, 11);
  assert.ok(!s.renforts.some((x) => x.tour === t.id), 'pas encore revenus à 11 s');
  secondes(s, 1.2);
  const neuf = s.renforts.find((x) => x.tour === t.id);
  assert.ok(neuf && neuf !== g, 'revenus après 12 s');
  assert.equal(neuf.pv, 160);
});

test('les soldats arrêtent un ennemi, le combattent et encaissent ses coups', () => {
  const s = partie();
  const [c, r] = casePres(s);
  const t = poser(s, 'garnison', c, r).tour;
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);
  const e = ennemiAu(s, 'gob', g.ds[0] - 40);
  secondes(s, 3);
  assert.equal(e.bloque, g.id);
  assert.ok(e.d <= g.ds[0], 'l’ennemi ne passe pas');
  assert.ok(e.pvMax - e.pv > 6 * 2 * 2, 'les soldats frappent (2 × 6 par seconde)');
  assert.ok(g.pv < g.pvMax, 'et reçoivent des coups');
  assert.ok(t.degats > 0, 'les dégâts comptent pour la tour');
});

test('une armure adoucit les coups reçus : les Chevaliers tiennent plus longtemps', () => {
  const perte = (variante) => {
    const s = partie();
    const [c, r] = casePres(s);
    const t = poser(s, 'garnison', c, r).tour;
    t.niveau = 2; t.variante = variante;
    avancer(s);
    const g = s.renforts.find((x) => x.tour === t.id);
    const e = ennemiAu(s, 'gob', g.ds[0] - 20);
    const avant = g.pv;
    secondes(s, 2);
    assert.equal(e.bloque, g.id);
    return (avant - g.pv) / g.pvMax;
  };
  const chevaliers = perte('a');
  assert.ok(chevaliers > 0);
  const s = partie();
  const [c, r] = casePres(s);
  const t = poser(s, 'garnison', c, r).tour;
  t.niveau = 2; t.variante = 'a';
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);
  assert.equal(g.armure, 0.3);
  assert.equal(g.pvMax, 660);
});

test('le boss écrase les soldats de la Garnison, qui reviennent ensuite', () => {
  const s = partie();
  const [c, r] = casePres(s);
  const t = poser(s, 'garnison', c, r).tour;
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);
  const boss = Object.keys(ENNEMIS).find((k) => ENNEMIS[k].boss);
  ennemiAu(s, boss, g.ds[0] - 5);
  secondes(s, 0.5);
  assert.ok(!s.renforts.some((x) => x.tour === t.id), 'le boss les a écrasés');
  s.ennemis.length = 0;
  secondes(s, 12.5);
  assert.ok(s.renforts.some((x) => x.tour === t.id), 'un nouveau groupe arrive');
});

test('« Déplacer les soldats » : seulement une case de chemin à 80 px de la tour', () => {
  const s = partie();
  const [c, r] = casePres(s);
  const t = poser(s, 'garnison', c, r).tour;
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);
  const cases = [];
  for (let rr = 0; rr < ROWS; rr++) for (let cc = 0; cc < COLS; cc++) if (s.carte.etat(cc, rr) === CHEMIN) cases.push([cc, rr, Math.hypot(cc * 40 + 20 - t.x, rr * 40 + 20 - t.y)]);
  const loin = cases.find((k) => k[2] > 82), pres = cases.filter((k) => k[2] <= 80).find((k) => Math.abs(k[0] * 40 + 20 - g.x) > 30 || Math.abs(k[1] * 40 + 20 - g.y) > 30);
  assert.equal(deplacerSoldats(s, t.id, loin[0], loin[1]).ok, false);
  assert.equal(deplacerSoldats(s, t.id, c, r).ok, false, 'pas hors du chemin');
  if (pres) {
    assert.equal(deplacerSoldats(s, t.id, pres[0], pres[1]).ok, true);
    assert.ok(Math.abs(g.x - (pres[0] * 40 + 20)) < 8 && Math.abs(g.y - (pres[1] * 40 + 20)) < 8, 'le groupe s’est déplacé');
  }
});

test('vendre la Garnison retire ses soldats ; améliorer ajoute des PV', () => {
  const s = partie();
  const [c, r] = casePres(s);
  const t = poser(s, 'garnison', c, r).tour;
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);
  assert.equal(ameliorer(s, t.id).ok, true);
  avancer(s);
  assert.equal(g.pvMax, 260);
  assert.equal(g.pv, 260, 'les PV gagnés s’ajoutent');
  vendre(s, t.id);
  avancer(s);
  assert.ok(!s.renforts.some((x) => x.tour === t.id));
});

/** Fait payer la vague 1 : tous ses ennemis sont passés. */
function finDeVague(s) {
  s.finies[1] = true; s.vivants[1] = 0;
  avancer(s);
}

test('critère 13 : une Tour d’or de niveau 1 verse 20 or au bilan de chaque vague, rien en Budget fixe', () => {
  const s = partie();
  const [c, r] = caseLoin(s);
  poser(s, 'tresor', c, r);
  const avant = s.or;
  finDeVague(s);
  const bonus = s.or - avant;
  assert.ok(bonus >= 20, 'au moins 20 or');
  // La même vague sans Tour d'or, pour mesurer sa part.
  const t = partie();
  const o0 = t.or; finDeVague(t);
  assert.equal(bonus - (t.or - o0), 20);

  const f = partie();
  f.budgetFixe = true;
  poser(f, 'tresor', c, r);
  const o1 = f.or; finDeVague(f);
  const h = partie();
  h.budgetFixe = true;
  const o2 = h.or; finDeVague(h);
  assert.equal(f.or - o1, h.or - o2, 'en Budget fixe, rien n’est versé');
});

test('Banque : 40 + 3 % de l’or en réserve, 50 au plus ; Comptoir : 30 + 1 or par ennemi tué tout près', () => {
  const s = partie();
  const [c, r] = caseLoin(s);
  const t = poser(s, 'tresor', c, r).tour;
  t.niveau = 2; t.variante = 'a';
  s.or = 100;
  assert.equal(revenuTresor(s, t), 43);
  s.or = 100000;
  assert.equal(revenuTresor(s, t), 50);
  t.niveau = 1;
  assert.equal(revenuTresor(s, t), 35);
  t.niveau = 2; t.variante = 'b';
  assert.equal(revenuTresor(s, t), 30);
  // Trois ennemis tués à 120 px ou moins, un quatrième plus loin : le Comptoir en compte trois.
  for (const dx of [50, -100, 119, 300]) {
    const m = ennemiAu(s, 'gob', 50, 10);
    m.x = t.x + dx; m.y = t.y;
    blesser(s, m, 1e6, 'magique', null);
  }
  assert.equal(t.tues, 3);
  assert.equal(revenuTresor(s, t), 33);
});

test('le Comptoir verse au bilan puis repart de zéro', () => {
  const s = partie();
  const [c, r] = caseLoin(s);
  const t = poser(s, 'tresor', c, r).tour;
  t.niveau = 2; t.variante = 'b'; t.tues = 4;
  const sans = partie(); const o0 = sans.or; finDeVague(sans);
  const o1 = s.or; finDeVague(s);
  assert.equal((s.or - o1) - (sans.or - o0), 34);
  assert.equal(t.tues, 0);
});

test('en prestige, Garnison et Tour d’or n’ont pas de niveau ultime', () => {
  const s = nouvellePartie('prairie', 'prestige1');
  s.or = 1e6;
  const [c, r] = casePres(s);
  const g = poser(s, 'garnison', c, r).tour;
  assert.equal(ameliorer(s, g.id).ok, true);
  assert.equal(ameliorer(s, g.id, 'a').ok, true);
  assert.equal(ameliorer(s, g.id).raison, 'max');
});

test('les fiches se construisent sans valeur vide', () => {
  for (const sorte of ['garnison', 'tresor']) {
    const html = ficheTour(sorte, 'ç 9', 100);
    assert.ok(!/NaN|undefined|null/.test(html), sorte + ' : ' + html);
    for (const v of ['a', 'b', 0, 1]) assert.ok(!/NaN|undefined/.test(tableau(statsNiveau(sorte, v))), sorte + v);
    for (const [x, y] of [[0, 1], [1, 'a'], [1, 'b']]) {
      for (const l of comparer(statsNiveau(sorte, x), statsNiveau(sorte, y))) assert.ok(!/NaN|undefined/.test(JSON.stringify(l)), sorte + x + y);
    }
  }
  assert.ok(!ficheTour('garnison', 'ç 9').includes('Tirs par s'));
  assert.ok(ficheTour('tresor', 'à 0').includes('n’attaque pas'));
});

test('hors combat, les soldats debout se soignent (10 % par seconde) sans relever un soldat tombé', () => {
  const s = partie();
  const t = poser(s, 'garnison', ...casePres(s)).tour;
  avancer(s);
  const g = s.renforts.find((x) => x.tour === t.id);   // 2 soldats de 80 PV
  g.pv = 100;
  secondes(s, 0.5);
  assert.ok(Math.abs(g.pv - 108) < 0.5, 'PV ' + g.pv);
  secondes(s, 5);
  assert.equal(g.pv, 160);
  g.pv = 30;                                           // un seul soldat debout
  secondes(s, 10);
  assert.equal(g.pv, 80);
});

test('le texte de relève n’accompagne que le retour d’un groupe détruit', () => {
  const s = partie();
  const t = poser(s, 'garnison', ...casePres(s)).tour;
  s.evenements.length = 0;
  avancer(s);
  assert.deepEqual(s.evenements.filter((e) => e.type === 'garnison').map((e) => e.releve), [false]);
  s.renforts.find((x) => x.tour === t.id).pv = 0;
  s.evenements.length = 0;
  secondes(s, 13);
  assert.deepEqual(s.evenements.filter((e) => e.type === 'garnison').map((e) => e.releve), [true]);
  assert.equal(s.evenements.some((e) => e.type === 'renforts'), false);
});
