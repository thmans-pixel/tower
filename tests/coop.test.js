// Coopération à deux (spec 027, lot 2) : gestes, « Prêt », pause, vitesse, instantanés.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nouvellePartie, avancer, peutPoser, poser, lancerMeteores, appelerRenforts, classement, composition, statsEffectives } from '../src/sim/partie.js';
import { HOTE, INVITE, nouvelleCoop, appliquerGeste, suivreCoop, enPause, vitesseSuivante } from '../src/sim/coop.js';
import { instantane, alleger, entreePartie, partieRecue, appliquerInstantane, lisser, PROTOCOLE, TAILLE_MAX } from '../src/sim/instantane.js';
import { genererCarte } from '../src/sim/generateur.js';
import { COLS, ROWS, DT } from '../src/sim/const.js';

const libres = (s, n) => {
  const l = [];
  for (let r = 0; r < ROWS && l.length < n; r++) for (let c = 0; c < COLS && l.length < n; c++) if (peutPoser(s, c, r)) l.push({ c, r });
  return l;
};
const filer = (v) => JSON.parse(JSON.stringify(v));   // comme après le réseau
const pas = (s, c, secondes) => { for (let i = 0; i < secondes / DT; i++) { avancer(s); suivreCoop(c, s); } };

test('bourse commune : l’invité pose, améliore, vend et cible ; les refus reviennent avec la raison', () => {
  const s = nouvellePartie('prairie'), c = nouvelleCoop();
  const [k, k2] = libres(s, 2);
  const or = s.or;
  assert.deepEqual(appliquerGeste(c, s, INVITE, { type: 'poser', sorte: 'archers', ...k }), { ok: true });
  assert.ok(s.or < or);
  assert.deepEqual(appliquerGeste(c, s, HOTE, { type: 'poser', sorte: 'archers', ...k }), { ok: false, raison: 'place' });
  const id = s.tours[0].id;
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'cibler', id, mode: 'fort' }).ok, true);
  assert.equal(s.tours[0].ciblage, 'fort');
  s.or = 10000;
  assert.equal(appliquerGeste(c, s, HOTE, { type: 'ameliorer', id }).ok, true);   // l'autre améliore la même tour
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'ameliorer', id }).raison, 'choix');
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'ameliorer', id, variante: 'b' }).ok, true);
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'vendre', id }).ok, true);
  assert.equal(s.tours.length, 0);
  s.or = 0;
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'poser', sorte: 'archers', ...k2 }).raison, 'or');
});

test('pouvoirs : recharge commune', () => {
  const s = nouvellePartie('prairie'), c = nouvelleCoop();
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'meteores', x: 100, y: 100 }).ok, true);
  assert.equal(appliquerGeste(c, s, HOTE, { type: 'meteores', x: 100, y: 100 }).raison, 'recharge');
  const [cc, cr] = s.carte.cheminCases[5];
  assert.equal(appliquerGeste(c, s, INVITE, { type: 'renforts', c: cc, r: cr }).ok, true);
});

test('un geste inconnu ou mal formé ne change rien et ne casse rien', () => {
  const s = nouvellePartie('prairie'), c = nouvelleCoop();
  const [k] = libres(s, 1);
  poser(s, 'archers', k.c, k.r);
  const id = s.tours[0].id;
  s.evenements.length = 0;
  const photo = () => JSON.stringify([instantane(s, c), s.carte.grille.length, s.pouvoirs]);
  const avant = photo();
  const faux = [null, undefined, 3, 'poser', [], {}, { type: 'detruire' }, { type: '__proto__' }, { type: 'constructor' },
    { type: 'poser' }, { type: 'poser', sorte: 'constructor', c: 1, r: 1 }, { type: 'poser', sorte: 'archers', c: 1.5, r: 1 },
    { type: 'poser', sorte: 'archers', c: -1, r: 3 }, { type: 'poser', sorte: 'archers', c: 1e9, r: 3 },
    { type: 'poserEvoluee', sorte: 'archers', c: 1, r: 1, variante: 'c' }, { type: 'ameliorer', id: String(id) },
    { type: 'vendre', id: -1 }, { type: 'cibler', id, mode: 'toString' }, { type: 'talent', id, talent: 'rien' },
    { type: 'activer', id, x: 10 }, { type: 'meteores', x: NaN, y: 4 }, { type: 'meteores', x: '4', y: 4 },
    { type: 'renforts', c: 3 }, { type: 'pret', oui: 'oui' }, { type: 'pause' }, { type: 'vitesse', v: 12 }, { type: 'appeler' }];
  for (const g of faux) assert.equal(appliquerGeste(c, s, INVITE, g).ok, false, JSON.stringify(g));
  assert.equal(appliquerGeste(c, s, 7, { type: 'vendre', id }).ok, false);
  assert.equal(photo(), avant);
  pas(s, c, 1);
});

test('« Prêt » : la vague part aux deux, ou au bout du compte à rebours', () => {
  const s = nouvellePartie('prairie'), c = nouvelleCoop();
  s.vies = 1000;   // sans tour : la partie ne doit pas se terminer
  appliquerGeste(c, s, HOTE, { type: 'pret', oui: true });
  pas(s, c, 120);
  assert.equal(s.vague, 0, 'la première vague attend les deux');
  appliquerGeste(c, s, HOTE, { type: 'pret', oui: false });
  appliquerGeste(c, s, INVITE, { type: 'pret', oui: true });
  assert.equal(s.vague, 0);
  appliquerGeste(c, s, HOTE, { type: 'pret', oui: true });
  assert.equal(s.vague, 1);
  assert.deepEqual(c.prets, [false, false]);
  assert.equal(appliquerGeste(c, s, HOTE, { type: 'pret', oui: true }).ok, false, 'pendant que la vague arrive');
  while (s.compte === null) pas(s, c, 1);
  // Bonus d'appel calculé au second « Prêt ».
  appliquerGeste(c, s, HOTE, { type: 'pret', oui: true });
  pas(s, c, 5);
  const or = s.or, bonus = Math.floor(Math.ceil(s.compte) * 2);
  appliquerGeste(c, s, INVITE, { type: 'pret', oui: true });
  assert.equal(s.vague, 2);
  assert.ok(s.or - or > 0 && s.or - or <= bonus * 2);
  while (s.compte === null) pas(s, c, 1);
  appliquerGeste(c, s, INVITE, { type: 'pret', oui: true });
  pas(s, c, s.compte + 0.1);
  assert.equal(s.vague, 3, 'au bout du compte');
  assert.deepEqual(c.prets, [false, false]);
});

test('vitesse : la baisse est immédiate, la hausse attend l’autre', () => {
  const s = nouvellePartie('prairie'), c = nouvelleCoop();
  const v = (qui, x) => appliquerGeste(c, s, qui, { type: 'vitesse', v: x });
  v(HOTE, 2);
  assert.equal(c.vitesse, 1);
  v(HOTE, 2);
  assert.equal(c.vitesse, 1, 'demander deux fois seul ne suffit pas');
  assert.equal(vitesseSuivante(c, INVITE), 2);
  v(INVITE, 2);
  assert.equal(c.vitesse, 2);
  v(INVITE, 1);
  assert.equal(c.vitesse, 1);
  // Cycle du bouton : à ×2, un appui demande ×3, le suivant redescend tout de suite à ×1.
  c.vitesse = 2;
  v(HOTE, vitesseSuivante(c, HOTE));
  assert.deepEqual(c.proposition, { par: HOTE, v: 3 });
  v(HOTE, vitesseSuivante(c, HOTE));
  assert.equal(c.vitesse, 1);
  assert.equal(c.proposition, null);
});

test('pause : chacun met en pause et reprend', () => {
  const s = nouvellePartie('prairie'), c = nouvelleCoop();
  appliquerGeste(c, s, INVITE, { type: 'pause', oui: true });
  appliquerGeste(c, s, HOTE, { type: 'pause', oui: true });
  assert.equal(c.pause, INVITE, 'le premier reste affiché');
  assert.ok(enPause(c));
  appliquerGeste(c, s, HOTE, { type: 'pause', oui: false });
  assert.ok(!enPause(c));
  c.absent = true;
  assert.ok(enPause(c));
});

/** Une partie bien remplie : tours variées, monstres, projectiles, pouvoirs. */
function bataille(carte = 'prairie') {
  const s = nouvellePartie(carte), c = nouvelleCoop();
  s.or = 100000;
  s.multPV *= 40;   // les monstres tiennent le temps de la photo
  const pres = libres(s, 400).filter((k) => s.carte.cheminCases.some(([i, j]) => Math.abs(i - k.c) <= 1 && Math.abs(j - k.r) <= 1));
  const sortes = ['archers', 'canon', 'givre', 'mage', 'baliste', 'tempete', 'poison', 'phare', 'garnison', 'tresor'];
  sortes.forEach((sorte, i) => assert.ok(poser(s, sorte, pres[i * 2].c, pres[i * 2].r).ok, sorte));
  appliquerGeste(c, s, HOTE, { type: 'ameliorer', id: s.tours[0].id });
  appliquerGeste(c, s, HOTE, { type: 'ameliorer', id: s.tours[0].id, variante: 'a' });
  appliquerGeste(c, s, HOTE, { type: 'pret', oui: true });
  appliquerGeste(c, s, INVITE, { type: 'pret', oui: true });
  for (let i = 0; i < 3000 && !(s.ennemis.length >= 3 && s.projectiles.length); i++) pas(s, c, DT);
  lancerMeteores(s, s.ennemis[0].x, s.ennemis[0].y);
  appelerRenforts(s, ...s.carte.cheminCases[8]);
  pas(s, c, 0.2);
  for (let i = 0; i < 200 && !s.projectiles.length; i++) pas(s, c, DT);
  assert.ok(s.ennemis.length && s.projectiles.length && s.renforts.length && s.meteores.length);
  return { s, c };
}

test('instantané relu : l’invité affiche la même partie que l’hôte', () => {
  for (const carte of ['prairie', 'desert', genererCarte(12, 'montagne', 25)]) {
    const { s, c } = bataille(carte);
    const entree = filer(entreePartie(s));
    const copie = partieRecue(entree);
    assert.deepEqual(copie.carte.cheminCases, s.carte.cheminCases);
    const evs = s.evenements.splice(0);
    const lu = appliquerInstantane(copie, filer(instantane(s, c, evs)));
    assert.ok(lu);
    assert.deepEqual({ ...lu.coop, vague: c.vague }, c);
    for (const k of ['or', 'vies', 'vague', 'fin', 'abattus', 'orGagne', 'viesDepart', 'nbVagues', 'difficulte']) assert.equal(copie[k], s[k], k);
    assert.equal(copie.tours.length, s.tours.length);
    s.tours.forEach((t, i) => {
      const u = copie.tours[i];
      for (const k of ['id', 'sorte', 'niveau', 'c', 'r', 'x', 'y', 'ciblage', 'abattus', 'depense']) assert.equal(u[k], t[k], k);
      assert.deepEqual(statsEffectives(copie, u), statsEffectives(s, t));
    });
    assert.deepEqual(classement(copie).map((x) => [x.id, x.nom]), classement(s).map((x) => [x.id, x.nom]));
    assert.equal(copie.ennemis.length, s.ennemis.length);
    s.ennemis.forEach((e, i) => {
      const f = copie.ennemis[i];
      assert.equal(f.sorte, e.sorte);
      assert.ok(Math.hypot(f.x - e.x, f.y - e.y) < 0.2);
      assert.ok(Math.abs(f.pv - e.pv) < 1.01);
    });
    assert.equal(copie.projectiles.length, s.projectiles.length);
    assert.equal(copie.meteores.length, s.meteores.length);
    assert.equal(copie.renforts.length, s.renforts.length);
    assert.ok(Math.abs(copie.pouvoirs.meteores - s.pouvoirs.meteores) < 0.1);
    assert.ok(Math.abs(copie.compte ?? 0) - Math.abs(s.compte ?? 0) < 0.1);
    assert.deepEqual(composition(copie, 2), composition(s, 2));
    assert.deepEqual(copie.evenements.map((e) => e.type).filter((t) => t !== 'blesse'), evs.map((e) => e.type).filter((t) => t !== 'blesse'));
    const nom = evs.find((e) => e.type === 'pose');
    assert.ok(!nom || copie.evenements.some((e) => e.type === 'pose'));
  }
});

test('lissage : entre deux instantanés les monstres avancent sans reculer ni s’échapper', () => {
  const { s, c } = bataille();
  const copie = partieRecue(filer(entreePartie(s)));
  appliquerInstantane(copie, filer(instantane(s, c)));
  pas(s, c, 0.1);
  appliquerInstantane(copie, filer(instantane(s, c)));
  const suivi = new Map(copie.ennemis.map((e) => [e.id, e.d]));
  for (let i = 0; i < 600; i++) {   // plus aucune nouvelle pendant 10 s
    lisser(copie, DT);
    for (const e of copie.ennemis) { assert.ok(e.d >= suivi.get(e.id)); suivi.set(e.id, e.d); }
  }
  for (const e of copie.ennemis) {
    const vrai = s.ennemis.find((x) => x.id === e.id);
    assert.ok(e.d - vrai.d < 80, 'pas plus de 0,4 s d’avance');
  }
});

test('un message mal formé de l’hôte est refusé en bloc, et aucun texte reçu n’arrive à l’écran', () => {
  const { s, c } = bataille();
  const entree = filer(entreePartie(s));
  assert.equal(partieRecue(null), null);
  for (const faux of [{ p: PROTOCOLE + 1 }, { carte: '__proto__' }, { carte: 'rien' }, { difficulte: 'constructor' }, { carte: undefined, alea: { graine: 1.5, theme: 'prairie', nbVagues: 25 } }])
    assert.equal(partieRecue({ ...entree, ...faux }), null, JSON.stringify(faux));
  const copie = partieRecue(entree);
  const bon = () => filer(instantane(s, c, [{ type: 'boss', sorte: 'ogre' }]));
  const sabotages = [
    (m) => { m.s[0] = '<b>'; }, (m) => { m.t[0][1] = '<img src=x>'; }, (m) => { m.t[0][6] = 'constructor'; }, (m) => { m.t[0][2] = 9; },
    (m) => { m.t[0][14] = ['<i>']; }, (m) => { m.e[0][1] = '__proto__'; }, (m) => { m.e[0][3] = 99; }, (m) => { m.p[0][0] = 'x'; },
    (m) => { m.g[0][3] = 1e9; }, (m) => { m.v = [{ type: 'etoile', tour: 1, x: 0, y: 0, etoiles: -1 }]; }, (m) => { m.v = [null]; },
    (m) => { m.e = Array(5000).fill(m.e[0]); }, (m) => { delete m.t; }, (m) => { m.c[0] = 50; },
  ];
  for (const f of sabotages) {
    const m = bon();
    f(m);
    assert.equal(appliquerInstantane(copie, m), null, String(f));
    assert.equal(copie.tours.length, 0);
  }
  const m = bon();
  m.v = [{ type: 'boss', sorte: 'ogre', nom: '<b>méchant</b>', autre: 1 }, { type: 'inconnu', nom: 'x' }];
  assert.ok(appliquerInstantane(copie, m));
  assert.deepEqual(copie.evenements, [{ type: 'boss', sorte: 'ogre', nom: 'Ogre chef de guerre' }]);
});

test('les messages tiennent dans la limite du serveur, et sous 100 ko/s', () => {
  const { s, c } = bataille();
  const modele = s.ennemis[0];
  const copie = partieRecue(filer(entreePartie(s)));
  const taille = () => alleger({ k: 'e', j: 1, r: [], ...instantane(s, c, s.evenements) }).length;
  assert.ok(taille() < 9000);
  s.ennemis = Array.from({ length: 600 }, (_, i) => ({ ...modele, id: 1000 + i, d: i }));
  s.evenements = Array.from({ length: 3000 }, (_, i) => ({ type: 'blesse', id: 1000 + i, x: 500.123456, y: 300.123456, vol: false, armure: false }));
  const texte = alleger({ k: 'e', j: 1, r: [], ...instantane(s, c, s.evenements) });
  assert.ok(texte.length <= TAILLE_MAX);
  assert.ok(/^[\x20-\x7e]*$/.test(texte), 'un octet par caractère');
  assert.ok(appliquerInstantane(copie, JSON.parse(texte)));
});

test('les modes des lots suivants ne se lancent pas encore à deux', () => {
  assert.equal(entreePartie(nouvellePartie('prairie', 'normal', { infini: true })), null);
  assert.equal(entreePartie(nouvellePartie('labyrinthe', 'normal', { graine: 3 })), null);
  assert.equal(entreePartie(nouvellePartie('prairie', 'normal', { mutateurs: ['budget'] })), null);
});
