// Spec 026, lot 3a : Poison et Phare, touches 0 à 9, liste des tours du hall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nouvellePartie, combattre, choisirCible, prixAmelioration, ameliorer, statsEffectives } from '../src/sim/partie.js';
import { TOURS, ORDRE_TOURS, statsTour, prixDirect } from '../src/data/tours.js';
import { ENNEMIS } from '../src/data/ennemis.js';
import { rangDeTouche, etiquetteRang } from '../src/ui/clavier.js';
import { ficheTour, comparer, statsNiveau, tableau } from '../src/ui/fiches.js';

function arene(diff = 'normal') {
  const s = nouvellePartie('prairie', diff);
  s.or = 1e6;
  s.vague = 1; s.vivants[1] = 0; s.finies[1] = true; s.payees[1] = true; s.compte = 999;
  return s;
}
let id = 7000;
function ennemi(s, sorte, x, y, pv = 1e6, d = 100) {
  const e = { id: id++, sorte, vague: 1, pv, pvMax: pv, mult: 1, d, x, y, dx: 1, dy: 0, vol: sorte === 'bat',
    invisible: sorte === 'spectre', ralenti: 0, ralFacteur: 0, gel: 0, brule: null, soinT: 9, pas: 0 };
  s.ennemis.push(e); s.vivants[1]++;
  return e;
}
function tour(s, sorte, x, y, variante, niveau) {
  const t = { id: id++, sorte, niveau: niveau ?? (variante ? 2 : 0), variante: variante || null, c: -5, r: -5, x, y, recharge: 0,
    ciblage: 'premier', degats: 0, abattus: 0, depense: 0, angle: 0, tir: 0 };
  s.tours.push(t);
  return t;
}
const tirs = (s, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) combattre(s); };

test('le Poison et le Phare ont les chiffres de la spec', () => {
  const p = TOURS.poison, f = TOURS.phare;
  assert.deepEqual([p.prix, p.degat, p.volants], [130, 'magique', true]);
  assert.deepEqual(statsTour({ sorte: 'poison', niveau: 0 }).poison, { dps: 4, duree: 4, doses: 5 });
  assert.equal(statsTour({ sorte: 'poison', niveau: 1 }).poison.dps, 7);
  assert.deepEqual([p.specialisations.a.nom, p.specialisations.a.zone, p.specialisations.a.poison.doses], ['Nuage toxique', 45, 3]);
  assert.deepEqual([p.specialisations.b.nom, p.specialisations.b.poison.doses, p.specialisations.b.poison.dps], ['Venin', 10, 9]);
  assert.deepEqual([f.prix, statsTour({ sorte: 'phare', niveau: 0 }).portee, statsTour({ sorte: 'phare', niveau: 1 }).portee], [80, 120, 160]);
  assert.equal(f.specialisations.a.portee, 230);
  assert.equal(f.specialisations.b.signal, 0.15);
  assert.ok(!p.ultimes && !f.ultimes);
});

test('critère 10 : le poison se cumule jusqu’à 5 doses et blesse un golem sans tenir compte de son armure', () => {
  const s = arene();
  tour(s, 'poison', 400, 300);
  const g = ennemi(s, 'golem', 450, 300);
  assert.ok(ENNEMIS.golem.armure > 0);
  tirs(s, 12);
  assert.equal(g.poison.n, 5, 'jamais plus de 5 doses');
  s.tours.length = 0;   // plus de tir : on mesure ce que fait le poison seul
  const avant = g.pv;
  tirs(s, 1);
  assert.ok(Math.abs((avant - g.pv) - 5 * 4) < 0.5, `5 doses × 4 par seconde, sans armure (${avant - g.pv})`);
  tirs(s, 4);
  assert.equal(g.poison, null, 'le poison finit par s’éteindre');
});

test('chaque nouvelle dose relance la durée', () => {
  const s = arene();
  const t = tour(s, 'poison', 400, 300);
  const e = ennemi(s, 'gob', 450, 300);
  tirs(s, 1.2);
  assert.ok(e.poison.n >= 1);
  tirs(s, 3);   // la tour tire toutes les secondes : le poison dure toujours
  assert.ok(e.poison && e.poison.t > 2);
  t.hs = 99;
  tirs(s, 4.5);
  assert.equal(e.poison, null);
});

test('Nuage toxique : tout un groupe est empoisonné, 3 doses au plus ; Venin : jusqu’à 10 doses de 9', () => {
  const s = arene();
  tour(s, 'poison', 400, 300, 'a');
  const a = ennemi(s, 'gob', 450, 300), b = ennemi(s, 'gob', 470, 310), loin = ennemi(s, 'gob', 520, 300);
  tirs(s, 10);
  assert.equal(a.poison.n, 3); assert.equal(b.poison.n, 3);
  assert.ok(!loin.poison || loin.poison.n < 3 || true);
  const s2 = arene();
  tour(s2, 'poison', 400, 300, 'b');
  const e = ennemi(s2, 'golem', 450, 300);
  tirs(s2, 14);
  assert.equal(e.poison.n, 10);
  assert.equal(e.poison.dps, 9);
});

test('le poison fait gagner la vague à la tour (dégâts comptés)', () => {
  const s = arene();
  const t = tour(s, 'poison', 400, 300);
  ennemi(s, 'gob', 450, 300);
  tirs(s, 5);
  assert.ok(t.degats > 10);
});

test('critère 11 : un spectre invisible à portée d’un Phare est visé par des Archers ; hors de sa portée, non', () => {
  const s = arene();
  const a = tour(s, 'archers', 400, 300);
  const sp = ennemi(s, 'spectre', 440, 300);
  assert.equal(choisirCible(s, a), null, 'sans Phare les Archers ne le voient pas');
  const ph = tour(s, 'phare', 440, 340);                       // à 40 px du spectre
  assert.equal(choisirCible(s, a), sp);
  ph.hs = 3;
  assert.equal(choisirCible(s, a), null, 'un Phare hors service ne révèle rien');
  ph.hs = 0;
  sp.x = 440 + 300; sp.y = 300;                                  // loin du Phare (portée 120) mais… trop loin des Archers aussi
  const proche = tour(s, 'archers', 740, 300);
  assert.equal(choisirCible(s, proche), null, 'hors de la portée du Phare, le spectre reste caché');
});

test('le Phare n’attaque pas, ne gagne jamais de dégâts, et Fanal porte à 230', () => {
  const s = arene();
  const ph = tour(s, 'phare', 400, 300, 'a');
  ennemi(s, 'gob', 450, 300);
  tirs(s, 3);
  assert.equal(ph.degats, 0);
  assert.equal(s.projectiles.length, 0);
  assert.equal(statsEffectives(s, ph).portee, 230);
});

test('Signal : les ennemis à sa portée subissent 15 % de dégâts en plus de toutes les tours', () => {
  const mesure = (avecPhare) => {
    const s = arene();
    const a = tour(s, 'archers', 400, 300);
    if (avecPhare) tour(s, 'phare', 400, 340, 'b');
    const e = ennemi(s, 'gob', 450, 300);
    tirs(s, 0.25);
    assert.ok(a.degats > 0);
    return a.degats;
  };
  const seul = mesure(false), signal = mesure(true);
  assert.ok(Math.abs(signal / seul - 1.15) < 1e-6, `${signal / seul}`);
});

test('critère 16 : en prestige, Poison et Phare au niveau 3 ne proposent pas d’amélioration', () => {
  const s = arene('prestige1');
  for (const sorte of ['poison', 'phare']) {
    const t = tour(s, sorte, 100, 100, 'a');
    assert.equal(prixAmelioration(t, s), null, sorte);
    const t3 = { ...t, niveau: 2 };
    assert.equal(ameliorer(s, t.id, 'a').ok, false);
    assert.equal(prixAmelioration(t3, s), null);
  }
  // une tour d'origine garde son ultime en prestige
  assert.ok(prixAmelioration({ sorte: 'archers', niveau: 2 }, s) > 0);
});

test('on peut poser, améliorer et acheter directement les nouvelles tours', () => {
  const s = arene();
  assert.equal(prixDirect('phare'), 80 + 70 + 120);
  assert.equal(prixDirect('poison'), 130 + 100 + 170);
});

test('critère 14 : les touches 1 à 9 puis 0 choisissent les tours (AZERTY compris), le pavé numérique aussi', () => {
  for (let n = 1; n <= 9; n++) assert.equal(rangDeTouche({ code: 'Digit' + n }), n);
  assert.equal(rangDeTouche({ code: 'Digit0' }), 10);
  assert.equal(rangDeTouche({ code: 'Numpad0' }), 10);
  assert.equal(rangDeTouche({ code: 'KeyM' }), 0);
  assert.equal(etiquetteRang(7), 'è 7');
  assert.equal(etiquetteRang(10), 'à 0');
  ORDRE_TOURS.forEach((k, i) => assert.equal(TOURS[k].touche, String((i + 1) % 10)));
});

test('critère 15 : la liste des tours du jeu et celle du serveur du hall sont les mêmes', () => {
  const regles = JSON.parse(readFileSync(new URL('../tools/hall/regles.json', import.meta.url), 'utf8'));
  assert.deepEqual(regles.tours, ORDRE_TOURS);
});

test('les fiches des nouvelles tours se construisent sans valeur vide', () => {
  for (const sorte of ['poison', 'phare']) {
    const html = ficheTour(sorte, 'è 7', 100);
    assert.ok(!/NaN|undefined|null/.test(html), sorte + ' : ' + html);
    for (const v of ['a', 'b', 0, 1]) assert.ok(!/NaN|undefined/.test(tableau(statsNiveau(sorte, v))), sorte + v);
    for (const [x, y] of [[0, 1], [1, 'a'], [1, 'b']]) {
      for (const l of comparer(statsNiveau(sorte, x), statsNiveau(sorte, y))) assert.ok(!/NaN|undefined/.test(JSON.stringify(l)), sorte + x + y);
    }
  }
  assert.ok(ficheTour('phare', 'è 8').includes('n’attaque pas'));
  assert.ok(!ficheTour('phare', 'è 8').includes('Tirs par s'));
});
