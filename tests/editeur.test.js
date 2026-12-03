// Spec 026, lot 9 : éditeur de cartes (critères 33 et 34).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prolonger, reculer, refus, verifier, carteDessinee, codeCarte, lireCodeCarte, cheminFini, brancheFinie, MESSAGES } from '../src/sim/editeur.js';
import { genererTrace, genererCarte } from '../src/sim/generateur.js';
import { nouvellePartie, avancer, appelerVague } from '../src/sim/partie.js';
import { scoreHall } from '../src/sim/hall.js';
import { progressionVide, retenirCarte, relire, cleMutateurs, enregistrerMutateurs, MAX_CARTES_CREEES } from '../src/sim/progression.js';
import { CHEMIN } from '../src/sim/carte.js';

const vide = (autres = {}) => ({ chemin: [], branche: [], theme: 'prairie', nbVagues: 20, graine: 4242, ...autres });
/** Trace des points l'un après l'autre ; échoue au premier refus. */
function tracer(d, ...points) {
  for (const [c, r] of points) {
    const res = prolonger(d, c, r);
    assert.ok(res.ok, `(${c}, ${r}) : ${res.raison}`);
    d = res.dessin;
  }
  return d;
}
// 36 cases : deux couloirs verticaux, puis la porte.
const SIMPLE = [[0, 2], [5, 2], [5, 12], [12, 12], [12, 7], [20, 7]];
const simple = (autres) => tracer(vide(autres), ...SIMPLE);
/** La même avec une seconde entrée en bas, qui rejoint le premier couloir. */
const double = (autres) => tracer(simple(autres), [0, 8], [5, 8]);

/** Cases d'un chemin donné par ses angles (le premier est hors de l'écran). */
function cases(angles) {
  const out = [];
  let [c, r] = angles[0];
  for (const [c1, r1] of angles.slice(1)) while (c !== c1 || r !== r1) { c += Math.sign(c1 - c); r += Math.sign(r1 - r); out.push([c, r]); }
  return out;
}

test('un tracé valide donne une carte qui se joue', () => {
  const d = simple();
  assert.ok(cheminFini(d));
  assert.equal(refus(d), null);
  const r = carteDessinee(d);
  assert.ok(r.ok);
  assert.deepEqual(r.carte.chemins, [[[-1, 2], [5, 2], [5, 12], [12, 12], [12, 7], [20, 7]]]);
  const s = nouvellePartie(r.carte, 'normal');
  assert.equal(s.nbVagues, 20);
  assert.equal(s.carte.etat(5, 7), CHEMIN);
  appelerVague(s);
  for (let i = 0; i < 120; i++) avancer(s);
  assert.ok(s.ennemis.length > 0);
});

test('seconde entrée : elle s’arrête où elle rejoint le chemin, et donne un second trajet', () => {
  const d = tracer(simple(), [0, 8], [9, 8]);   // on vise au-delà : elle s’arrête sur le couloir de la colonne 5
  assert.ok(brancheFinie(d));
  assert.deepEqual(d.branche[d.branche.length - 1], [5, 8]);
  assert.equal(prolonger(d, 0, 5).raison, 'fini');
  const s = nouvellePartie(carteDessinee(d).carte);
  assert.equal(s.carte.sols.length, 2);
  assert.ok(s.carte.sols[1].longueur < s.carte.sols[0].longueur);
});

test('refus : coupé, qui se touche, qui revient sur lui-même, trop court, inachevé, avec la raison', () => {
  assert.equal(prolonger(vide(), 3, 5).raison, 'depart');
  assert.equal(prolonger(vide(), 0, 0).raison, 'depart');
  const d = tracer(vide(), [0, 5], [6, 5]);
  assert.equal(prolonger(d, 8, 9).raison, 'coupe');
  assert.equal(prolonger(d, 3, 5).raison, 'boucle');
  assert.equal(prolonger(tracer(d, [6, 6]), 3, 6).raison, 'contact');            // couloirs collés
  assert.equal(prolonger(tracer(d, [6, 7]), 3, 7).raison, 'contact');            // une seule case pour bâtir
  assert.ok(prolonger(tracer(d, [6, 8]), 3, 8).ok);                              // deux cases : accepté
  assert.equal(prolonger(tracer(vide(), [0, 7], [19, 7], [19, 4]), 23, 4).ok, true);
  assert.equal(prolonger(tracer(vide(), [0, 6], [19, 6]), 22, 6).raison, 'chateau');
  assert.equal(carteDessinee(tracer(vide(), [0, 7], [20, 7])).raison, 'court');
  assert.equal(carteDessinee(d).raison, 'porte');
  assert.equal(carteDessinee(tracer(simple(), [0, 8], [2, 8])).raison, 'jonction');
  assert.equal(carteDessinee({ ...simple(), nbVagues: 12 }).raison, 'reglages');
  const coupe = simple();
  coupe.chemin = coupe.chemin.filter((_, i) => i !== 8);
  assert.equal(carteDessinee(coupe).raison, 'coupe');
  for (const k of ['depart', 'coupe', 'boucle', 'contact', 'court', 'long', 'porte', 'jonction']) assert.ok(MESSAGES[k]);
});

test('effacer la dernière case : la seconde entrée d’abord', () => {
  let d = double();
  const n = d.chemin.length, b = d.branche.length;
  d = reculer(d);
  assert.deepEqual([d.chemin.length, d.branche.length], [n, b - 1]);
  for (let i = 1; i < b; i++) d = reculer(d);
  assert.equal(reculer(d).chemin.length, n - 1);
});

test('les tracés du générateur respectent les règles de l’éditeur', () => {
  for (let g = 1; g <= 500; g++) {
    const t = genererTrace(g);
    const chemin = cases(t.chemins[0]);
    let branche = [];
    if (t.chemins[1]) {
      const autre = cases(t.chemins[1]);
      branche = autre.slice(0, autre.findIndex(([c, r]) => chemin.some(([i, j]) => i === c && j === r)) + 1);
    }
    assert.equal(verifier({ chemin, branche }), null, 'graine ' + g);
  }
});

test('le code redonne exactement la même carte ; un code abîmé est refusé', () => {
  for (const d of [simple(), double({ theme: 'desert', nbVagues: 30, graine: 99999 }), double({ theme: 'montagne', graine: 1 })]) {
    const code = codeCarte(d);
    assert.match(code, /^TDM1-[A-Za-z0-9_-]+$/);
    const r = lireCodeCarte(` ${code.slice(0, 12)}\n${code.slice(12)} `);
    assert.ok(r.ok);
    assert.deepEqual(r.dessin, d);
    assert.deepEqual(r.carte, carteDessinee(d).carte);
    const i = 8, autre = code[i] === 'A' ? 'B' : 'A';
    for (const abime of [code.slice(0, i) + autre + code.slice(i + 1), code.slice(0, -3), code + 'AA', 'TDM1-', 'bonjour', '']) assert.equal(lireCodeCarte(abime).ok, false, abime);
  }
});

test('une carte créée n’est jamais classée ; les 5 dernières et son record restent sur l’appareil', () => {
  const carte = carteDessinee(simple()).carte;
  const s = nouvellePartie(carte, 'normal');
  Object.assign(s, { fin: 'victoire', vague: 20 });
  assert.deepEqual(scoreHall(s, carte), []);
  let p = progressionVide();
  const codes = [1, 2, 3, 4, 5, 6, 7].map((graine) => codeCarte(simple({ graine })));
  for (const c of codes) p = retenirCarte(p, c);
  p = retenirCarte(p, codes[4]);
  assert.equal(p.cartesCreees.length, MAX_CARTES_CREEES);
  assert.deepEqual(p.cartesCreees.slice(0, 2), [codes[4], codes[6]]);
  p = enregistrerMutateurs(p, carte, 'normal', 12).progression;
  const q = relire(JSON.parse(JSON.stringify({ ...p, cartesCreees: [...p.cartesCreees, 'TDM1-faux'] })));
  assert.deepEqual(q.cartesCreees, p.cartesCreees);
  assert.equal(q.mutateurs[cleMutateurs(carte)].normal, 12);
  assert.notEqual(cleMutateurs(carte), cleMutateurs(genererCarte(4242, 'prairie', 20)));
});
