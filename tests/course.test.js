// Spec 026, lot 7 : course en différé contre un fantôme (critères 29 à 31).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, avancer, appelerVague, blesser } from '../src/sim/partie.js';
import { courseDe, codeCourse, lireCourse, nouvellePartieCourse, fantomeA, comparer, verdict, peutDefier, resultat } from '../src/sim/course.js';
import { nouvellePartieDefi } from '../src/sim/defi.js';
import { genererCarte } from '../src/sim/generateur.js';
import { scoreHall } from '../src/sim/hall.js';
import { LABYRINTHE } from '../src/data/labyrinthe.js';

/** Joue sans tour jusqu'à la fin, en appelant la vague 1. */
function finir(s) {
  appelerVague(s);
  for (let i = 0; i < 60 * 3600 && !s.fin; i++) { avancer(s); s.evenements.length = 0; }
  assert.ok(s.fin);
  return s;
}
/** Course de labyrinthe finie : les monstres sont mis à terre à la main dès leur arrivée (`coups` par vague). */
function courirLaby(s, coups = 1) {
  const faits = new Set();
  s.vies = 90;
  appelerVague(s);
  for (let i = 0; i < 60 * 3600 && !s.fin; i++) {
    avancer(s);
    if (!faits.has(s.vague) && s.ennemis.length) { faits.add(s.vague); for (let k = 0; k < coups; k++) blesser(s, s.ennemis[0], 1e12, 'magique', null); }
    s.vies = Math.max(s.vies, 50);
    s.evenements.length = 0;
  }
  return s;
}
const alea = () => nouvellePartie(genererCarte(42, 'desert', 20), 'difficile', { mutateurs: ['rapides', 'boss'] });

test('29 : le code d’une partie sur carte aléatoire redonne carte, difficulté, mutateurs et fil', () => {
  const s = finir(alea()), c = courseDe(s), code = codeCourse(c);
  assert.match(code, /^TDC1-[A-Za-z0-9_-]+$/);
  const r = lireCourse('  ' + code.slice(0, 12) + ' \n' + code.slice(12));
  assert.ok(r.ok);
  assert.deepEqual(r.course, c);
  assert.deepEqual([c.graine, c.theme, c.nbVagues, c.difficulte, c.mutateurs], [42, 'desert', 20, 'difficile', ['rapides', 'boss']]);
  assert.equal(c.fil.length, s.vague);
  const ami = nouvellePartieCourse(r.course);
  assert.deepEqual([ami.carte.def.chemins, ami.difficulte, ami.mutateurs, ami.or], [s.carte.def.chemins, 'difficile', ['rapides', 'boss'], alea().or]);
});

test('29 : défi de la semaine et labyrinthe', () => {
  for (const s of [finir(nouvellePartieDefi('2026-S49')), courirLaby(nouvellePartie('labyrinthe', 'prestige3', { graine: 7, course: true }))]) {
    const c = courseDe(s), r = lireCourse(codeCourse(c));
    assert.deepEqual(r.course, c);
    const ami = nouvellePartieCourse(r.course);
    assert.deepEqual([ami.defi, ami.courseLaby, ami.difficulte, ami.toursPermises, ami.mutateurs], [s.defi, s.courseLaby, s.difficulte, s.toursPermises, s.mutateurs]);
  }
});

test('29 : un code abîmé, coupé ou étranger est refusé', () => {
  const code = codeCourse(courseDe(finir(alea())));
  const abime = code.slice(0, 10) + (code[10] === 'A' ? 'B' : 'A') + code.slice(11);
  for (const x of [abime, code.slice(0, -3), code + 'AAAA', 'TDM1-' + code.slice(5), 'TDC1-', '', null, 'TDC1-' + 'A'.repeat(700)]) assert.deepEqual(lireCourse(x), { ok: false }, String(x));
});

test('seules les cartes aléatoires, le défi et la course de labyrinthe donnent un code', () => {
  assert.equal(peutDefier(finir(nouvellePartie('prairie', 'difficile'))), false);
  assert.equal(courseDe(alea()), null);   // pas finie
  const laby = nouvellePartie('labyrinthe', 'normal', { graine: 7 });
  laby.fil.push({ t: 1, vies: 20, aTerre: 0 }); laby.fin = 'victoire';
  assert.equal(peutDefier(laby), false);
});

test('30 : le fantôme suit le fil selon le temps de jeu', () => {
  const c = { fil: [{ t: 5, vies: 20, aTerre: 0 }, { t: 30, vies: 14, aTerre: 3 }], fin: { victoire: false, temps: 50, vies: 0, vague: 2, aTerre: 9 } };
  assert.deepEqual(fantomeA(c, 4), { vague: 0, vies: null, aTerre: 0, termine: false, victoire: false });
  assert.deepEqual(fantomeA(c, 5), { vague: 1, vies: 20, aTerre: 0, termine: false, victoire: false });
  assert.deepEqual(fantomeA(c, 49.9), { vague: 2, vies: 14, aTerre: 3, termine: false, victoire: false });
  assert.deepEqual(fantomeA(c, 60), { vague: 2, vies: 0, aTerre: 9, termine: true, victoire: false });
});

test('ordre d’une course : victoire, vies, vague, puis temps le plus court', () => {
  const r = (victoire, vies, vague, temps, aTerre = 0) => ({ victoire, vies, vague, temps, aTerre });
  assert.equal(comparer(r(true, 1, 20, 900), r(false, 5, 20, 100)), 1);
  assert.equal(comparer(r(true, 3, 20, 900), r(true, 5, 20, 950)), -1);
  assert.equal(comparer(r(false, 0, 12, 400), r(false, 0, 11, 300)), 1);
  assert.equal(comparer(r(true, 5, 20, 800), r(true, 5, 20, 900)), 1);
  assert.equal(comparer(r(true, 5, 20, 800), r(true, 5, 20, 800)), 0);
  assert.equal(comparer(r(false, 0, 9, 500, 80), r(true, 60, 15, 400, 79), true), 1);
});

test('rejouer la même partie fait égalité avec son propre fantôme', () => {
  const s = finir(alea()), t = finir(nouvellePartieCourse(lireCourse(codeCourse(courseDe(s))).course));
  assert.equal(verdict(t), 'egalite');
});

test('31 : la course de labyrinthe s’arrête après la vague 15, malgré les 100 vies', () => {
  const s = nouvellePartie('labyrinthe', 'normal', { graine: 7, course: true });
  assert.equal(s.nbVagues, LABYRINTHE.vaguesCourse);
  appelerVague(s);
  s.vies = LABYRINTHE.objectif + 5;
  avancer(s);
  blesser(s, s.ennemis[0], 1e12, 'magique', null);
  assert.equal(s.fin, null);
  courirLaby(s);
  assert.deepEqual([s.fin, s.vague, s.fil.length], ['victoire', 15, 15]);
  assert.equal(appelerVague(s).ok, false);
  assert.deepEqual(scoreHall(s, 'labyrinthe'), []);
});

test('31 : en labyrinthe, gagne celui qui a mis à terre le plus de monstres', () => {
  const course = () => nouvellePartie('labyrinthe', 'normal', { graine: 7, course: true });
  const peu = courseDe(courirLaby(course(), 1)), s = nouvellePartieCourse(peu);
  courirLaby(s, 3);
  assert.ok(resultat(s).aTerre > peu.fin.aTerre);
  assert.equal(verdict(s), 'gagne');
  const beaucoup = courseDe(s), t = nouvellePartieCourse(beaucoup);
  assert.equal(verdict(courirLaby(t, 1)), 'perd');
});
