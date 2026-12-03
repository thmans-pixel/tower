// Point d'entrée : relie la logique (src/sim), l'affichage (src/render), le son et l'interface.
import { W, H, T, DT, COLS, ROWS } from './sim/const.js';
import { CARTES } from './data/cartes.js';
import { TOURS, ORDRE_TOURS, prixDirect } from './data/tours.js';
import { nouvellePartie, avancer, poser, poserEvoluee, ameliorer, vendre, cibler, appelerVague, peutPoser, lancerMeteores, appelerRenforts, deplacerSoldats, pouvoirPret, activer, choisirTalent,
  poserMur, vendreMur, annulerPrevu, raisonPose, caseLibre, scoreMutateurs, tourPermise } from './sim/partie.js';
import { LABYRINTHE } from './data/labyrinthe.js';
import { aideCase } from './render/labyrinthe.js';
import { POUVOIRS, ORDRE_POUVOIRS } from './data/pouvoirs.js';
import { POUVOIRS_TOUR } from './data/talents.js';
import { CHEMIN } from './sim/carte.js';
import { etoilesPartie, enregistrerVictoire, enregistrerInfini, enregistrerBossRush, enregistrerAleatoire, enregistrerLabyrinthe, enregistrerMutateurs, enregistrerDefi, aleatoireOuvert, difficulteOuverte, progressionVide } from './sim/progression.js';
import { genererCarte } from './sim/generateur.js';
import { defiDeLaSemaine, nouvellePartieDefi, semaineISO, scoreDefi } from './sim/defi.js';
import { filtrerMutateurs } from './data/mutateurs.js';
import { scoreInfini } from './sim/partie.js';
import { HallUi } from './ui/hall.js';
import { EditeurUi } from './ui/editeur.js';
import { SalonUi } from './ui/salon.js';
import { Deux } from './ui/deux.js';
import { entreePartie, lisser } from './sim/instantane.js';
import { CourseUi } from './ui/course.js';
import { nouvellePartieCourse } from './sim/course.js';
import { charger, enregistrer, effacer, chargerReglages, chargerReglagesTours } from './ui/sauvegarde.js';
import { appliquerReglages, reglagesModifies as difficulteModifiee } from './data/difficultes.js';
import { appliquerReglagesTours, reglagesToursModifies } from './data/reglages-tours.js';
import { fusionner } from './sim/transfert.js';
import { chargerDecors } from './render/decors.js';
import { chargerModeles } from './render/modeles.js';
import { Vue } from './render/vue.js';
import { Son } from './audio/son.js';
import { Musique, AIRS_DE_PARTIE } from './audio/musique.js';
import { Mobile } from './ui/mobile.js';
import { ENNEMIS } from './data/ennemis.js';
import { Interface } from './ui/interface.js';
import { rangDeTouche } from './ui/clavier.js';

// Spec 025 : réglages essayés depuis admin.html ; la partie jouée avec eux ne compte pas (bilanPartie, hall).
if (chargerReglages()) appliquerReglages(chargerReglages());
if (chargerReglagesTours()) appliquerReglagesTours(chargerReglagesTours());
/** Chiffres d'essai (difficulté ou tours) : rien n'est enregistré et rien ne part au hall of fame. */
const reglagesModifies = () => difficulteModifiee() || reglagesToursModifies();
if (reglagesModifies()) {
  const bandeau = document.createElement('p');
  bandeau.textContent = 'Réglages d’essai actifs (admin.html) : les parties ne comptent pas.';
  bandeau.style.cssText = 'position:fixed;left:0;right:0;bottom:0;margin:0;padding:6px;text-align:center;background:#7a2a1a;color:#fff;font:14px system-ui;z-index:50';
  document.body.appendChild(bandeau);
}

const $ = (id) => document.getElementById(id);
const toile = $('toile');
const vue = new Vue(toile);
// Pièces d'or qui filent vers le compteur (spec 012) : position du compteur sur la toile, et pulsation à l'arrivée.
vue.cibleOr = () => {
  const r = toile.getBoundingClientRect(), o = document.getElementById('or').getBoundingClientRect();
  const k = toile.width / r.width;
  return { x: (o.left + o.width / 2 - r.left) * k, y: (o.top + o.height / 2 - r.top) * k };
};
vue.surPiece = () => {
  son.jouer('piece');
  const c = document.getElementById('or').parentElement;
  c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
};
const son = new Son();
const musique = new Musique(son);
const decors = {};
let partie = null;          // partie en cours
let apercu = null;          // carte affichée derrière les écrans de menu
let idCarte = 'prairie';
let courseActuelle = {};       // course en différé de la partie en cours : { labyrinthe: true } ou { fantome } (spec 026, lot 7)
let mode = 'campagne';         // choix de l'écran des cartes : campagne, carte aléatoire, défi, mode infini, boss rush ou labyrinthe
let mutateurs = [];            // cases cochées sur l'écran des cartes (spec 026), gardées jusqu'au rechargement de la page
const alea = { theme: 'prairie', longueur: 25, graine: numeroAuHasard(), vignette: null };
const laby = { graine: numeroAuHasard(), vignette: null };   // terrain du labyrinthe montré au menu, puis joué
let defi = null;               // défi de la semaine montré au menu (spec 026, lot 6) : { regles, vignette }
let progression = charger();   // cartes débloquées, étoiles, difficulté choisie, son
son.actif = progression.son;
son.volMusique = progression.volMusique;
son.volEffets = progression.volEffets;
musique.vivaldi = progression.vivaldi;
vue.reduits = progression.effetsReduits;
vue.barres = progression.barresVie;
let ecran = 'titre';
let lancement = 0;             // une partie qui attend ses décors est abandonnée si l'on a changé d'écran entre-temps
let vitesse = 1, enPause = false, reste = 0, avant = performance.now(), finMontree = false;
const ui = {
  construction: null, fantome: null, selection: null, pouvoir: null, visee: null,
  niveauPose: '1',  // niveau de pose (spec 024) : '1' ou 'a' / 'b' = tour de niveau 3 achetée d'un coup, avec cette spécialisation
  verrou: null,     // tour verrouillée par un appui long (tablette) : on en pose plusieurs à la suite
  peutPoser: (c, r) => partie && peutPoser(partie, c, r, ui.niveauPose === '1' ? 1 : 3, ui.construction),
  caseLibre: (c, r) => partie && caseLibre(partie, c, r),
  raisonPose: (c, r) => (partie ? raisonPose(partie, c, r, ui.niveauPose === '1' ? 1 : 3, ui.construction) : 'place'),
  surChemin: (c, r) => partie && (partie.labyrinthe ? partie.carte.cheminCases.some(([i, j]) => i === c && j === r) : partie.carte.etat(c, r) === CHEMIN),
  survol: null,     // case sous la souris (bulle d'aide du labyrinthe)
  aide: null,       // case touchée au doigt : sa bulle reste quelques secondes
};
const prixDe = (sorte) => (sorte === 'mur' ? LABYRINTHE.prixMur : ui.niveauPose === '1' ? TOURS[sorte].prix : prixDirect(sorte));
const cleCase = (c, r) => r * COLS + c;

const interfaceJeu = new Interface({
  construire, pouvoir: choisirPouvoir, verrouiller, appel, pause: basculerPause, vitesse: changerVitesse, son: basculerSon, effets: basculerEffets, barres: basculerBarres,
  volumes: () => ({ musique: son.volMusique, effets: son.volEffets }),
  volume: (voie, v) => { if (voie === 'musique') son.volMusique = progression.volMusique = v; else son.volEffets = progression.volEffets = v; son.appliquer(); enregistrer(progression); },
  essaiSon: () => son.jouer('piece'),
  vivaldi: () => { progression.vivaldi = !progression.vivaldi; musique.regler(progression.vivaldi); enregistrer(progression); afficherCartes(); son.jouer('clic'); },
  recommencer: () => partie && !deux.invite && interfaceJeu.question('Recommencer la partie depuis la vague 1 ?', () => commencer(idCarte, true, courseActuelle)),
  menu: () => {
    const vers = () => (deux.invite ? quitterDeux() : montrer('cartes'));
    if (partie && !partie.fin) interfaceJeu.question(deux.invite ? 'Quitter la partie à deux ?' : 'Quitter la partie et revenir aux cartes ?', vers);
    else vers();
  },
  ecran: (nom) => {
    if (!deux.actif) return montrer(nom);
    if (deux.invite) return quitterDeux();
    if (nom === 'titre') return interfaceJeu.question('Quitter le jeu à deux ?', quitterDeux);
    montrer(nom);
  }, carte: (id) => commencer(id), rejouer: () => commencer(idCarte, !!courseActuelle.fantome, courseActuelle),
  enfant: (v) => { progression.enfant = v; progression.ageRepondu = true; enregistrer(progression); son.jouer('clic'); },
  difficulte: (d) => { if (!difficulteOuverte(progression, d)) return; progression.difficulte = d; enregistrer(progression); afficherCartes(); son.jouer('clic'); },
  mode: (m) => { mode = m; afficherCartes(); son.jouer('clic'); },
  mutateur: (nom, coche) => { mutateurs = filtrerMutateurs(coche ? [...mutateurs, nom] : mutateurs.filter((m) => m !== nom)); afficherCartes(); son.jouer('clic'); },
  alea: async (changement) => {
    if (changement.graine === 'hasard') changement.graine = numeroAuHasard();
    Object.assign(alea, changement);
    alea.vignette = await vignetteAleatoire();
    afficherCartes();
    son.jouer('clic');
  },
  jouerAleatoire: () => commencer(genererCarte(alea.graine, alea.theme, alea.longueur)),
  creerCarte: () => { son.jouer('clic'); editeurUi.ouvrir(); },
  jouerLabyrinthe: () => commencer('labyrinthe', true),
  courseLabyrinthe: () => commencer('labyrinthe', true, { labyrinthe: true }),
  jouerDefi: () => commencer(defiDuJour().regles.carte),
  autreLabyrinthe: () => { laby.vignette = null; afficherCartes(); son.jouer('clic'); },
  progression: () => progression,
  reunir: (q) => { progression = fusionner(progression, q); enregistrer(progression); afficherCartes(); son.jouer('clic'); },
  effacer: () => { const { enfant, ageRepondu } = progression; effacer(); progression = { ...progressionVide(), enfant, ageRepondu }; mode = 'campagne'; son.actif = true; afficherCartes(); },
  deselectionner: () => { ui.selection = null; },
  classement: () => { ui.classement = !ui.classement; son.jouer('clic'); },
  niveauPose: (v) => { if (['1', 'a', 'b'].includes(v)) { ui.niveauPose = v; son.jouer('clic'); } },
  choisirTour: (id) => { ui.selection = id; ui.construction = null; son.jouer('clic'); },
  ameliorer: (variante) => { const id = ui.selection; ordre({ type: 'ameliorer', id, variante }, () => ameliorer(partie, id, variante), (r) => { if (!r.ok) son.jouer('erreur'); }); },
  vendre: () => { const id = ui.selection; ordre({ type: 'vendre', id }, () => vendre(partie, id), (r) => { if (r.ok && !r.prevu && ui.selection === id) ui.selection = null; }); },
  annulerVente: () => {
    const t = partie && partie.tours.find((x) => x.id === ui.selection);
    if (t && !annulerPrevu(partie, t.c, t.r).ok) { son.jouer('erreur'); vue.texte(t.x, t.y - 30, 'Le passage serait bouché', '#ff8a7a'); }
  },
  cibler: (m) => { const id = ui.selection; ordre({ type: 'cibler', id, mode: m }, () => cibler(partie, id, m), () => son.jouer('clic')); },
  deplacer: () => { ui.deplacer = ui.deplacer === ui.selection ? null : ui.selection; son.jouer('clic'); },
  talent: (talent) => { const id = ui.selection; ordre({ type: 'talent', id, talent }, () => choisirTalent(partie, id, talent), (r) => son.jouer(r.ok ? 'clic' : 'erreur')); },
  pouvoirTour: () => pouvoirDeTour(),
});

// Hall of fame (spec 018) : seul src/ui/hall.js parle au réseau.
const hallUi = new HallUi({
  progression: () => progression,
  retenir: (changements) => { Object.assign(progression, changements); enregistrer(progression); },
  son: (nom) => son.jouer(nom),
});

// Jouer à deux (spec 027) : src/ui/salon.js parle au serveur de salons, src/ui/deux.js mène la partie à deux.
const salonUi = new SalonUi({
  progression: () => progression,
  retenir: (changements) => { Object.assign(progression, changements); enregistrer(progression); },
  son: (nom) => son.jouer(nom),
  bloque: () => (reglagesModifies() ? 'Réglages d’essai actifs (admin.html) : pas de jeu à deux.' : null),
  ensemble: (hote, autre) => {
    const enCours = hote && deux.interrompue && deux.partie && partie === deux.partie && !partie.fin;
    deux.relier(hote, autre);
    document.body.classList.toggle('adeux', true);
    document.body.classList.toggle('invite', !hote);
    $('b-fin-cartes').textContent = hote ? 'Cartes' : 'Quitter';
    if (!hote) return;   // l'invité attend la carte
    salonUi.cacher();
    if (enCours) deux.commencer(partie);   // un invité est revenu : la partie reprend, en pause
    else montrer('cartes');
  },
  message: (d) => deux.recevoir(d),
  parti: () => { if (deux.partie) deux.interrompre(); else if (ecran === 'cartes') montrer('titre'); },
  rompu: () => finDeux(),
  quitte: () => finDeux(),
});
const deux = new Deux({
  relayer: (texte) => salonUi.relayer(texte),
  demarrer: (p) => { salonUi.cacher(); commencerRecu(p); },
  attendre: () => { montrer('titre'); salonUi.montrer(); },
  refuser: (message) => salonUi.finir(message),
});

/** Le jeu à deux s'arrête : retour à l'écran titre, sans partie. */
function finDeux() {
  if (!deux.actif) return;
  deux.oublier();
  document.body.classList.remove('adeux', 'invite');
  $('b-fin-cartes').textContent = 'Cartes';
  mode = 'campagne';
  montrer('titre');
}

// Éditeur de cartes (spec 026, lot 9) : une carte créée se joue comme une carte aléatoire, jamais classée.
const editeurUi = new EditeurUi({
  progression: () => progression,
  retenir: (q) => { progression = q; enregistrer(progression); },
  jouer: (carte) => commencer(carte),
  son: (nom) => son.jouer(nom),
});

// Course en différé (spec 026, lot 7) : code d'un ami, bandeau du fantôme, verdict et code de fin.
const courseUi = new CourseUi({
  jouer: (course) => commencer(course.type === 'labyrinthe' ? 'labyrinthe' : null, true, { fantome: course }),
  son: (nom) => son.jouer(nom),
});

async function decorsDe(id) {
  return decors[id] || (decors[id] = await chargerDecors(id));
}

/**
 * Un geste du joueur : seul, il s'applique tout de suite (`direct`) ; à deux, il passe par l'hôte. Dans les deux cas
 * `suite(reponse)` donne le retour à l'écran.
 */
function ordre(geste, direct, suite = () => {}) {
  if (!partie) return;
  if (!deux.actif) return suite(direct());
  const jouee = partie;
  deux.ordre(geste, (r) => { if (partie === jouee) suite(r); });
}

/** Le joueur quitte le salon de lui-même. */
function quitterDeux() {
  salonUi.fermer();
  finDeux();
}

function montrer(nom) {
  ecran = nom;
  lancement++;
  if (nom !== 'jeu') { partie = null; ui.classement = false; ui.selection = null; ui.construction = null; enPause = false; ui.aide = null; deux.quitterPartie(); }
  interfaceJeu.montrerEcran(nom);
  if (nom === 'cartes') afficherCartes();
}

let vignettes = {};
function vignette(id) {
  const src = vignettes[id];
  if (!src) return null;
  const c = document.createElement('canvas');
  c.width = W / 2; c.height = H / 2;
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** Le défi de la semaine d'aujourd'hui (date de l'appareil), refait quand la semaine change. */
function defiDuJour() {
  const d = new Date();
  const semaine = semaineISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
  if (!defi || defi.regles.semaine !== semaine) {
    const neuf = defi = { regles: defiDeLaSemaine(semaine), vignette: null };
    vignetteCarte(neuf.regles.carte).then((v) => { neuf.vignette = v; if (ecran === 'cartes') afficherCartes(); });
  }
  return defi;
}

/** Écran des cartes selon le mode choisi (un mode qui n'est pas encore ouvert retombe sur la campagne). */
function afficherCartes() {
  if (((mode === 'infini' || mode === 'bossrush') && !progression.infiniOuvert) || ((mode === 'aleatoire' || mode === 'defi') && !aleatoireOuvert(progression))) mode = 'campagne';
  if (mode === 'aleatoire' && !alea.vignette) { vignetteAleatoire().then((v) => { alea.vignette = v; afficherCartes(); }); }
  if (mode === 'labyrinthe' && !laby.vignette) {   // un nouveau terrain à chaque passage par le menu
    laby.graine = numeroAuHasard();
    vignetteLabyrinthe().then((v) => { laby.vignette = v; afficherCartes(); });
  }
  if (deux.actif && mode !== 'aleatoire') mode = 'campagne';   // à deux : les autres modes au lot 5
  interfaceJeu.listeCartes(CARTES, vignette, progression, mode, alea, laby, mutateurs, mode === 'defi' ? defiDuJour() : null, deux.actif ? deux.autre : null);
  interfaceJeu.majVivaldi(progression.vivaldi);
}

function numeroAuHasard() {
  return 1 + Math.floor(Math.random() * 99999);
}

/** Aperçu de la carte aléatoire choisie, dessiné sur une toile à part. */
function vignetteAleatoire() {
  return vignetteCarte(genererCarte(alea.graine, alea.theme, alea.longueur));
}

async function vignetteCarte(def) {
  const t = document.createElement('canvas');
  t.width = W; t.height = H;
  const v = new Vue(t);
  const etat = nouvellePartie(def);
  v.modeles = vue.modeles;
  v.preparer(etat.carte, await decorsDe(def.id));
  v.dessiner(etat, { construction: null, selection: null }, 0);
  return t;
}

/** Aperçu du terrain de labyrinthe proposé au menu. */
async function vignetteLabyrinthe() {
  const t = document.createElement('canvas');
  t.width = W; t.height = H;
  const v = new Vue(t);
  const etat = nouvellePartie('labyrinthe', 'normal', { graine: laby.graine });
  v.modeles = vue.modeles;
  v.preparer(etat.carte, await decorsDe('prairie'));
  v.dessiner(etat, { construction: null, selection: null }, 0);
  return t;
}

/**
 * `id` : nom d'une carte de la campagne, description d'une carte aléatoire (genererCarte), ou 'labyrinthe'.
 * `memeTerrain` (labyrinthe) : rejoue le terrain en cours au lieu d'en tirer un nouveau.
 * `course` : { labyrinthe: true } = course de labyrinthe ; { fantome } = contre le code d'un ami, qui impose tout.
 */
async function commencer(id, memeTerrain = false, course = {}) {
  courseActuelle = course;
  const fantome = course.fantome ? nouvellePartieCourse(course.fantome) : null;
  if (fantome) id = fantome.labyrinthe ? 'labyrinthe' : fantome.carte.def;
  idCarte = id;
  const maze = id === 'labyrinthe';
  if (maze && !memeTerrain) laby.graine = numeroAuHasard();
  if (fantome && maze) laby.graine = fantome.carte.def.graine;
  if (maze) { laby.vignette = null; mode = 'labyrinthe'; }
  const jeton = ++lancement;
  const d = await decorsDe(maze ? 'prairie' : typeof id === 'object' ? id.id : id);
  if (jeton !== lancement) return;
  const neuve = fantome || (id.defi ? nouvellePartieDefi(id.defi)   // le défi impose sa difficulté, ses tours et ses mutateurs
    : nouvellePartie(id, progression.difficulte, { bossRush: !maze && typeof id !== 'object' && mode === 'bossrush' && progression.infiniOuvert, infini: !maze && typeof id !== 'object' && mode === 'infini' && progression.infiniOuvert, graine: laby.graine, mutateurs: deux.actif ? [] : mutateurs, course: course.labyrinthe }));
  if (deux.actif && !entreePartie(neuve)) return;   // mode pas encore jouable à deux
  entrer(neuve, d);
  if (deux.actif) deux.commencer(neuve);
}

/** Affiche la partie `neuve` et remet les commandes à zéro. */
function entrer(neuve, decor) {
  partie = neuve;
  vue.preparer(partie.carte, decor);
  Object.assign(ui, { construction: null, fantome: null, selection: null, pouvoir: null, visee: null, verrou: null, viseTour: null, deplacer: null, aide: null });
  vitesse = 1; enPause = false; reste = 0; finMontree = false;
  interfaceJeu.signature = '';
  ecran = 'jeu';
  interfaceJeu.montrerEcran('jeu');
}

/** Invité : la partie envoyée par l'hôte commence. */
async function commencerRecu(p) {
  montrer('titre');
  const jeton = lancement;
  const theme = p.carte.def.id;
  const d = await decorsDe(theme);
  if (jeton !== lancement || deux.partie !== p) return;
  idCarte = p.carte.def.aleatoire ? p.carte.def : theme;
  courseActuelle = {};
  entrer(p, d);
}

function construire(sorte) {
  if (!partie || partie.fin || (sorte === 'mur' && !partie.labyrinthe)) return;
  if (sorte !== 'mur' && !tourPermise(partie, sorte)) { son.jouer('erreur'); return; }
  ui.construction = ui.construction === sorte ? null : sorte;
  if (ui.verrou !== ui.construction) ui.verrou = null;
  ui.selection = null; ui.pouvoir = null; ui.visee = null;
  son.jouer('clic');
}

function appel() {
  ordre({ type: 'pret', oui: deux.pretOui() }, () => appelerVague(partie));
}

function basculerPause() {
  if (!partie || partie.fin) return;
  ordre({ type: 'pause', oui: deux.coop.pause === null }, () => { enPause = !enPause; return { ok: true }; });
}

function changerVitesse() {
  if (!partie) return;
  ordre({ type: 'vitesse', v: deux.vitesseVoulue() }, () => { vitesse = vitesse === 3 ? 1 : vitesse + 1; return { ok: true }; });
}

function basculerEffets() {
  vue.reduits = !vue.reduits;
  progression.effetsReduits = vue.reduits;
  enregistrer(progression);
}

function basculerBarres() {
  vue.barres = !vue.barres;
  progression.barresVie = vue.barres;
  enregistrer(progression);
  son.jouer('clic');
}

function basculerSon() {
  son.actif = !son.actif;
  progression.son = son.actif;
  son.appliquer();
  enregistrer(progression);
}

/** Fin de partie : étoiles et déblocages enregistrés, puis l'écran de fin. */
function bilanPartie(s) {
  const bilan = { etoiles: s.labyrinthe ? 0 : etoilesPartie(s), nouvelles: [], infini: false, record: false };
  if (reglagesModifies()) return bilan;   // spec 025 : chiffres d'essai, rien n'est enregistré
  if (deux.actif) return { ...bilan, note: 'À deux : ni record ni déblocage pour l’instant.' };   // spec 027 : lot 6
  if (s.courseLaby) { bilan.etoiles = 0; return bilan; }   // course de labyrinthe : aucun record
  if (s.defi) {   // spec 026, lot 6 : ni étoiles ni autres records, seulement le meilleur score de la semaine
    const r = enregistrerDefi(progression, s.defi, scoreDefi(s));
    progression = r.progression;
    enregistrer(progression);
    bilan.etoiles = 0;
    bilan.record = r.record;
    return bilan;
  }
  if (s.labyrinthe) {
    if (s.fin === 'victoire') {
      const r = enregistrerLabyrinthe(progression, s.difficulte, s.vague);
      progression = r.progression;
      enregistrer(progression);
      bilan.record = r.record;
    }
  } else if (s.carte.def.dessinee) {
    // Carte créée : ni étoiles, ni compteur, ni classement ; seul le record avec mutateurs (plus bas).
    bilan.etoiles = etoilesPartie(s);
  } else if (s.carte.def.aleatoire) {
    // Contre un fantôme, la difficulté vient du code : elle ne compte que si elle est déjà ouverte ici.
    if (s.fin === 'victoire' && difficulteOuverte(progression, s.difficulte)) { progression = enregistrerAleatoire(progression, s.difficulte); enregistrer(progression); }
  } else if (s.bossRush) {   // spec 026, lot 8 : ni étoiles ni déblocage, seulement le record
    const r = enregistrerBossRush(progression, idCarte, s.difficulte, scoreInfini(s), s.vies);
    progression = r.progression;
    enregistrer(progression);
    bilan.etoiles = 0;
    bilan.record = r.record;
  } else if (s.infini) {
    const r = enregistrerInfini(progression, idCarte, scoreInfini(s));
    progression = r.progression;
    enregistrer(progression);
    bilan.record = r.record;
  } else if (s.fin === 'victoire') {
    const r = enregistrerVictoire(progression, idCarte, s.difficulte, bilan.etoiles);
    progression = r.progression;
    enregistrer(progression);
    bilan.nouvelles = r.nouvelles.map((c) => CARTES[c].nom);
    bilan.infini = r.infini;
  }
  if (s.mutateurs.length && s.fin === 'victoire') {   // spec 026 : record de score avec mutateurs, sur l'appareil seulement
    const r = enregistrerMutateurs(progression, idCarte, s.difficulte, scoreMutateurs(s));
    progression = r.progression;
    enregistrer(progression);
    bilan.record = r.record;
  }
  return bilan;
}

// ---------------------------------------------------------------- pointeur et clavier

function caseSous(e) {
  const r = toile.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
  return { c: Math.floor(x / T), r: Math.floor(y / T) };
}

function verrouiller(sorte) {
  if (!partie || partie.fin) return;
  ui.verrou = ui.verrou === sorte ? null : sorte;
  if (ui.verrou) { ui.construction = sorte; ui.selection = null; ui.pouvoir = null; }
  son.jouer('clic');
}

function choisirPouvoir(nom) {
  if (!partie || partie.fin) return;
  if (!pouvoirPret(partie, nom)) { son.jouer('erreur'); return; }
  ui.pouvoir = ui.pouvoir === nom ? null : nom;
  ui.construction = null; ui.selection = null; ui.fantome = null; ui.visee = null;
  son.jouer('clic');
}

function pointSous(e) {
  const r = toile.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
  return { x, y, c: Math.floor(x / T), r: Math.floor(y / T) };
}

/** Un point de la carte, ramené dans ses bords. */
const dansCarte = (v) => ({ x: Math.max(0, Math.min(W, v.x)), y: Math.max(0, Math.min(H, v.y)) });

/** Lance le pouvoir choisi au point visé. */
function lancerPouvoir(v) {
  const nom = ui.pouvoir;
  const meteores = nom === 'meteores';
  ordre(meteores ? { type: 'meteores', ...dansCarte(v) } : { type: 'renforts', c: v.c, r: v.r },
    () => (meteores ? lancerMeteores(partie, v.x, v.y) : appelerRenforts(partie, v.c, v.r)),
    (res) => {
      if (res.ok) { if (ui.pouvoir === nom) { ui.pouvoir = null; ui.visee = null; } return; }
      son.jouer('erreur');
      vue.texte(v.x, v.y - 10, res.raison === 'place' ? 'Sur le chemin seulement' : 'Pas encore prêt', '#ff8a7a');
    });
}

toile.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const k = caseSous(e);
  ui.survol = k;
  if (ui.construction) {
    // Souris enfoncée avec l'outil Mur : on trace une ligne de murs en glissant.
    const change = !ui.fantome || ui.fantome.c !== k.c || ui.fantome.r !== k.r;
    ui.fantome = k;
    if (change && ui.construction === 'mur' && e.buttons === 1 && partie && caseLibre(partie, k.c, k.r) && partie.or >= LABYRINTHE.prixMur) poserMur(partie, k.c, k.r);
  }
  if (ui.pouvoir || ui.viseTour) ui.visee = pointSous(e);
});
toile.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { ui.fantome = null; ui.visee = null; ui.survol = null; } });
toile.addEventListener('contextmenu', (e) => { e.preventDefault(); ui.viseTour = null; ui.construction = null; ui.selection = null; ui.pouvoir = null; ui.visee = null; ui.verrou = null; });
toile.addEventListener('pointerdown', (e) => {
  son.reveiller();
  if (mobile.actif && e.pointerType !== 'mouse') return;   // au doigt sur téléphone : gestes du mode mobile
  if (e.button > 0) return;
  toucher(e);
});

/** Pose la tour choisie en (c, r) ; `serie` garde la tour choisie s'il reste assez d'or. */
function batir(c, r, serie) {
  const mur = ui.construction === 'mur';
  // L'outil Mur retire un mur déjà là (ou annule un mur prévu) : on dessine et on gomme avec le même outil.
  if (mur && (partie.labyrinthe.murs.has(cleCase(c, r)) || partie.labyrinthe.prevus.some((p) => p.c === c && p.r === r && p.type === 'poseMur'))) { retirer(c, r); return; }
  const sorte = ui.construction, niveau = ui.niveauPose;
  ordre(niveau === '1' ? { type: 'poser', sorte, c, r } : { type: 'poserEvoluee', sorte, c, r, variante: niveau },
    () => (mur ? poserMur(partie, c, r) : niveau === '1' ? poser(partie, sorte, c, r) : poserEvoluee(partie, sorte, c, r, niveau)),
    (res) => {
      if (res.ok) {
        if (res.prevu) { son.jouer('clic'); vue.texte(c * T + T / 2, r * T - 6, 'Prévu', '#8fe0ff'); }
        if (ui.construction !== sorte) return;
        if ((serie || mur) && partie.or >= prixDe(sorte)) ui.fantome = mobile.actif ? null : ui.fantome;
        else {
          if (serie || mur) vue.texte(c * T + T / 2, r * T - 22, 'Pas assez d’or', '#ff8a7a');
          ui.construction = null; ui.fantome = null; ui.verrou = null;
        }
      } else {
        son.jouer('erreur');
        if (res.raison !== 'bouche') vue.texte(c * T + T / 2, r * T, res.raison === 'or' ? 'Pas assez d’or' : res.raison === 'population' ? 'Population maximale atteinte' : res.raison === 'chemin' ? 'À 2 cases du chemin au plus' : 'Impossible ici', '#ff8a7a');
      }
    });
}

/** Labyrinthe : retire le mur de la case, ou annule ce qui y était prévu. Renvoie vrai si la case était concernée. */
function retirer(c, r) {
  const l = partie.labyrinthe;
  const prevu = l.prevus.find((p) => p.c === c && p.r === r);
  if (prevu && prevu.type === 'venteTour') return false;   // une tour à vendre se gère dans son panneau
  if (!prevu && !l.murs.has(cleCase(c, r))) return false;
  const x = c * T + T / 2, y = r * T - 6;
  if (prevu) {
    const res = annulerPrevu(partie, c, r);
    if (res.ok) { son.jouer('clic'); vue.texte(x, y, 'Annulé', '#8fe0ff'); }
    else { son.jouer('erreur'); vue.texte(x, y, 'Le passage serait bouché', '#ff8a7a'); }
    return true;
  }
  const res = vendreMur(partie, c, r);
  if (res.ok && res.prevu) { son.jouer('clic'); vue.texte(x, y, 'Retiré à la fin de la vague', '#8fe0ff'); }
  return true;
}

/** Pouvoir actif de la tour choisie (bouton de la fiche ou touche A) : direct, ou en attente d'un point pour la Salve et le Carreau royal. */
function pouvoirDeTour(point = null) {
  const t = partie && partie.tours.find((x) => x.id === ui.selection);
  const d = t && POUVOIRS_TOUR[t.sorte];
  if (!d) return;
  if (d.cible && !point) {
    if (t.niveau < 2 || t.pouvoirT > 0) { son.jouer('erreur'); return; }
    ui.viseTour = ui.viseTour === t.id ? null : t.id;
    son.jouer('clic');
    return;
  }
  ordre({ type: 'activer', id: t.id, ...(point ? dansCarte(point) : {}) },
    () => (point ? activer(partie, t.id, point.x, point.y) : activer(partie, t.id)),
    (r) => {
      if (r.ok) { ui.viseTour = null; ui.visee = null; son.jouer('clic'); return; }
      son.jouer('erreur');
      const msg = { portee: 'Hors de portée', cible: 'Aucune cible', recharge: 'En recharge', niveau: 'Niveau 3 requis', hs: 'Hors service' }[r.raison];
      if (msg) vue.texte(t.x, t.y - 30, msg, '#ff8a7a');
    });
}

/** Un clic ou un toucher sur la carte. */
function toucher(e) {
  if (!partie) return;
  const { c, r } = caseSous(e);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
  const doigt = e.pointerType !== 'mouse';
  if (ui.pouvoir) {
    // Au doigt, le premier toucher montre la zone ; on lance par ✔ (mobile) ou par un second toucher.
    const v = pointSous(e);
    if (doigt && (!ui.visee || Math.hypot(ui.visee.x - v.x, ui.visee.y - v.y) > 24)) { ui.visee = v; return; }
    lancerPouvoir(v);
    return;
  }
  if (ui.viseTour && ui.viseTour === ui.selection) { pouvoirDeTour(pointSous(e)); return; }
  ui.viseTour = null;
  if (ui.deplacer && ui.deplacer === ui.selection) {   // Garnison : « Déplacer les soldats », puis une case du chemin
    const id = ui.deplacer;
    ordre({ type: 'deplacer', id, c, r }, () => deplacerSoldats(partie, id, c, r), (res) => {
      if (res.ok) { if (ui.deplacer === id) ui.deplacer = null; son.jouer('clic'); }
      else { son.jouer('erreur'); vue.texte(c * T + T / 2, r * T, 'Sur le chemin, à 2 cases de la tour', '#ff8a7a'); }
    });
    return;
  }
  ui.deplacer = null;
  if (ui.construction) {
    // Au doigt, le premier toucher montre la portée ; on bâtit par ✔ (mobile) ou par un second toucher.
    if (doigt && (!ui.fantome || ui.fantome.c !== c || ui.fantome.r !== r)) { ui.fantome = { c, r }; return; }
    batir(c, r, e.shiftKey || ui.verrou === ui.construction);
    return;
  }
  const t = partie.tours.find((x) => x.c === c && x.r === r);
  ui.selection = t ? t.id : null;
  if (t) son.jouer('clic');
  if (partie.labyrinthe && !t) {
    // Sans outil : toucher un mur le vend, toucher un élément prévu l'annule, toucher une zone montre son aide.
    if (!retirer(c, r) && doigt) ui.aide = aideCase(partie.carte.lab, c, r) ? { c, r, fin: performance.now() + 4500 } : null;
  }
}

// Mode mobile (spec 015) : gestes, zoom, boutons ✔ / ✖.
const mobile = new Mobile({
  toile, cadre: document.getElementById('cadre'),
  toucher: (e) => { son.reveiller(); toucher(e); },
  glisser: (e) => { if (ui.construction) ui.fantome = caseSous(e); if (ui.pouvoir) ui.visee = pointSous(e); },
  vise: () => !!(partie && ((ui.construction && ui.fantome) || (ui.pouvoir && ui.visee))),
  confirmer: () => {
    if (!partie) return;
    if (ui.pouvoir && ui.visee) lancerPouvoir(ui.visee);
    else if (ui.construction && ui.fantome) batir(ui.fantome.c, ui.fantome.r, ui.verrou === ui.construction);
  },
  annuler: () => { ui.construction = null; ui.fantome = null; ui.pouvoir = null; ui.visee = null; ui.verrou = null; son.jouer('clic'); },
});

/** Place les boutons ✔ / ✖ près de la case visée (téléphone). */
function majConfirmation() {
  if (!partie || partie.fin || ecran !== 'jeu') return mobile.majConfirmation(null);
  if (ui.construction && ui.fantome) {
    const { c, r } = ui.fantome;
    const mur = ui.construction === 'mur' && (partie.labyrinthe.murs.has(cleCase(c, r)) || partie.labyrinthe.prevus.some((p) => p.c === c && p.r === r));
    const libre = c >= 0 && r >= 0 && c < COLS && r < ROWS && peutPoser(partie, c, r, 1, ui.construction);
    return mobile.majConfirmation({ x: c * T + T / 2, y: r * T + T / 2 }, mur ? 'Retirer' : 'Bâtir', mur || (libre && partie.or >= prixDe(ui.construction)));
  }
  if (ui.pouvoir && ui.visee) return mobile.majConfirmation(ui.visee, 'Lancer', true);
  mobile.majConfirmation(null);
}

window.addEventListener('keydown', (e) => {
  son.reveiller();
  if (ecran !== 'jeu' || !partie) return;
  if (!document.getElementById('question').hidden || !$('deux').hidden) return;
  const rang = rangDeTouche(e);
  if (rang) { if (rang <= ORDRE_TOURS.length) construire(ORDRE_TOURS[rang - 1]); return; }
  if (partie.labyrinthe && (e.key === 'b' || e.key === 'B')) { construire('mur'); return; }
  const pv = ORDRE_POUVOIRS.find((n) => POUVOIRS[n].touche === e.key.toLowerCase());
  if (pv) { choisirPouvoir(pv); return; }
  if (e.key === ' ') { e.preventDefault(); basculerPause(); }
  else if (e.key === 'f' || e.key === 'F') changerVitesse();
  else if (e.key === 'v' || e.key === 'V') basculerBarres();
  else if (e.key === 'c' || e.key === 'C') { ui.classement = !ui.classement; son.jouer('clic'); }
  else if ((e.key === 'a' || e.key === 'A') && ui.selection) pouvoirDeTour();
  else if (e.key === 'Escape') { ui.viseTour = null; ui.deplacer = null; ui.construction = null; ui.selection = null; ui.fantome = null; ui.pouvoir = null; ui.visee = null; ui.verrou = null; }
});
window.addEventListener('pointerdown', () => son.reveiller(), { once: true });
document.addEventListener('visibilitychange', () => {
  if (deux.actif) deux.absence(document.hidden);
  if (!document.hidden || !partie || partie.fin) return;
  ordre({ type: 'pause', oui: true }, () => { enPause = true; return { ok: true }; });
});

// ---------------------------------------------------------------- taille de la carte à l'écran

const scene = document.getElementById('scene'), cadre = document.getElementById('cadre');
// Spec 013 : la carte prend toute la place possible ; si c'est la largeur qui manque (fenêtre haute), la boutique
// remonte juste sous la carte au lieu de laisser deux bandes vides.
const app = document.getElementById('app');
const ajuster = () => {
  app.classList.remove('etroit');
  const telephone = document.body.classList.contains('mobile');
  const marge = telephone ? 2 : 12;
  const l = scene.clientWidth - marge, h = scene.clientHeight - marge;
  const k = Math.max(0.2, Math.min(l / W, h / H));
  cadre.style.width = Math.floor(W * k) + 'px';
  cadre.style.height = Math.floor(H * k) + 'px';
  app.classList.toggle('etroit', !document.body.classList.contains('paysage') && l / W < h / H - 0.02);
  mobile.appliquer();
};
const observateur = new ResizeObserver(ajuster);
observateur.observe(app);

// ---------------------------------------------------------------- boucle

/** Air et intensité selon l'écran et la partie (spec 014, partie 2). L'air d'une partie est tiré au hasard. */
let airPartie = { partie: null, air: null };
/** Thème de décor d'une carte (le labyrinthe se joue sur la Prairie ; une carte aléatoire porte celui qu'on a choisi). */
const themeDe = (id) => (id === 'labyrinthe' ? 'prairie' : typeof id === 'object' ? id.id : id);
function majMusique() {
  let air = null, intensite = 0;
  if (!document.hidden && son.ac && son.volMusique > 0) {
    if (ecran !== 'jeu' || !partie) air = 'menu';
    else if (!partie.fin) {
      if (airPartie.partie !== partie) {
        const autres = AIRS_DE_PARTIE.filter((a) => a !== airPartie.air);   // pas deux fois le même air de suite
        airPartie = { partie, air: autres[Math.floor(Math.random() * autres.length)] };
      }
      air = progression.vivaldi ? themeDe(idCarte) : airPartie.air;   // Vivaldi : un enregistrement par thème de carte
      if (partie.ennemis.some((e) => ENNEMIS[e.sorte].boss)) air = 'boss';
      if (enPause && progression.vivaldi) air = 'menu';   // spec 021 : pendant la pause, le morceau du menu ; celui de la partie reprend après
      const enVague = partie.lancement || partie.ennemis.length > 0;
      intensite = enVague ? (Number.isFinite(partie.nbVagues) && partie.vague >= partie.nbVagues * 0.75 ? 2 : 1) : 0;
    }
  }
  if (air && son.ac && !musique.enMarche()) musique.nom = null;   // le son vient d'être réveillé : on relance
  musique.jouer(air, ecran !== 'jeu' || !partie ? 'menu' : partie);   // le contexte sert au mode Vivaldi (spec 020)
  musique.intensite = intensite;
}

function boucle(maintenant) {
  majMusique();
  const dtReel = Math.min(0.05, (maintenant - avant) / 1000);
  avant = maintenant;
  let dtJeu = 0;
  if (deux.actif && partie) { vitesse = deux.coop.vitesse; enPause = deux.enPause; }
  if (deux.invite) {   // spec 027 : l'invité ne calcule pas, il lisse ce qu'il reçoit
    if (partie && ecran === 'jeu' && !enPause && !partie.fin) { dtJeu = dtReel * vitesse; lisser(partie, dtJeu); }
  } else if (partie && ecran === 'jeu' && !enPause && !partie.fin) {
    reste += dtReel * vitesse;
    let n = 0;
    while (reste >= DT && n < 12) { avancer(partie); reste -= DT; dtJeu += DT; n++; }
    if (n === 12) reste = 0;
  }
  if (partie) {
    const evs = partie.evenements.splice(0);
    deux.noter(evs);
    vue.evenements(evs);
    if (evs.some((e) => e.type === 'aTerre')) {   // labyrinthe : le cœur bat à chaque vie gagnée
      const c = document.getElementById('vies').parentElement;
      c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
    }
    if (evs.some((e) => e.type === 'fuite')) {   // le cœur tremble et rougit (spec 012, lot C)
      const c = document.getElementById('vies').parentElement;
      c.classList.remove('aie'); void c.offsetWidth; c.classList.add('aie');
    }
    son.evenements(evs);
    if (partie.fin && !finMontree) {
      finMontree = true;
      ui.construction = null; ui.pouvoir = null;
      const bilan = bilanPartie(partie);
      setTimeout(() => {
        if (!partie || !partie.fin) return;
        interfaceJeu.fin(partie, bilan);
        if (deux.actif) return;   // spec 027 : ni course ni hall pour une partie à deux (hall au lot 6)
        courseUi.fin(partie, !reglagesModifies());
        // Un fantôme peut ramener le défi d'une semaine passée : celui-là ne se propose pas au hall.
        if (!reglagesModifies() && !(partie.fantome && partie.defi && partie.defi !== defiDuJour().regles.semaine)) hallUi.proposer(partie, idCarte);
      }, 1200);
    }
  }
  const dtEffets = enPause ? 0 : partie && !partie.fin ? dtJeu : dtReel;
  deux.tic(maintenant);
  vue.dessiner(partie || apercu, partie ? ui : { construction: null, selection: null }, dtEffets);
  interfaceJeu.maj(partie || apercu, ui, { vitesse, pause: enPause, son: son.actif, reduits: vue.reduits, barres: vue.barres, deux: deux.actif && partie ? deux.affichage() : null });
  courseUi.maj(ecran === 'jeu' ? partie : null);
  majAide();
  majConfirmation();
  requestAnimationFrame(boucle);
}

/** Labyrinthe : bulle d'aide de la case survolée (souris) ou touchée (doigt). */
function majAide() {
  let k = null;
  if (partie && partie.labyrinthe && ecran === 'jeu' && !partie.fin) {
    if (ui.aide && performance.now() > ui.aide.fin) ui.aide = null;
    k = ui.aide || (mobile.actif ? null : ui.survol);
  }
  const info = k && k.c >= 0 && k.r >= 0 && k.c < COLS && k.r < ROWS ? aideCase(partie.carte.lab, k.c, k.r) : null;
  interfaceJeu.majAide(info, k);
}

// Version en ligne (écrite par tools/deploiement/mettre-a-jour.sh) ; absente en local.
fetch('version.json', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null))
  .then((v) => {
    if (!v) return;
    const [a, m, j] = String(v.date).split('-');
    document.getElementById('version').textContent = `Version ${v.version} du ${j}/${m}/${a}`;
  })
  .catch(() => {});

// Démarrage : la Prairie s'affiche derrière l'écran titre.
(async () => {
  const [d, modeles] = await Promise.all([decorsDe('prairie'), chargerModeles()]);
  vue.modeles = modeles;
  interfaceJeu.iconesModeles(modeles);
  apercu = nouvellePartie('prairie');
  vue.preparer(apercu.carte, d);
  vue.dessiner(apercu, { construction: null, selection: null }, 0);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  c.getContext('2d').drawImage(toile, 0, 0);
  vignettes.prairie = c;
  // Vignettes des autres cartes jouables, dessinées sur une toile à part.
  for (const def of Object.values(CARTES)) {
    if (!def.ouverte || vignettes[def.id]) continue;
    const t = document.createElement('canvas');
    t.width = W; t.height = H;
    const v = new Vue(t);
    const etat = nouvellePartie(def.id);
    v.preparer(etat.carte, await decorsDe(def.id));
    v.dessiner(etat, { construction: null, selection: null }, 0);
    vignettes[def.id] = t;
  }
  const params = new URLSearchParams(location.search);
  if (params.has('graine')) laby.graine = Number(params.get('graine')) || 1;
  if (params.has('jouer')) await commencer(params.get('jouer') || 'prairie', params.has('graine'));
  else montrer('titre');
  if (params.has('test')) window.td = { musique, mobile, deux,  partie: () => partie, ui, vue, poser, poserMur, vendreMur, appelerVague, avancer, commencer };
  requestAnimationFrame(boucle);
})();
