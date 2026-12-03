// Jouer à deux (spec 027) : créer ou rejoindre un salon, accord de l'hôte. C'est le seul fichier du jeu qui ouvre une
// connexion vers le serveur de salons (`/api/salon`). Tout ce qui vient de l'autre joueur n'entre dans la page que par
// textContent.
import { pseudoEnfant, pseudoEnfantEnvoyable, pseudoValide } from '../sim/hall.js';
import { PSEUDO_MIN, PSEUDO_MAX } from '../data/pseudos.js';

const DELAI = 8000;
const INDISPONIBLE = 'Jeu à deux indisponible pour le moment.';
const $ = (id) => document.getElementById(id);
const texte = (v) => String(v ?? '').slice(0, PSEUDO_MAX);

export class SalonUi {
  /** `actions` : { progression(), retenir(changements), son(nom) } — main.js garde la progression. */
  constructor(actions) {
    this.a = actions;
    this.ws = null;
    this.etape = 'entree';      // entree, ouvert (hôte : code affiché), attente (invité), ensemble
    this.hote = false;
    this.autre = '';
    this.demande = null;        // { n, pseudo } : la demande que l'hôte voit
    $('b-deux').onclick = () => this.ouvrir();
    $('b-deux-fermer').onclick = () => this.fermer();
    const repondre = (enfant) => () => { this.a.retenir({ enfant, ageRepondu: true }); this.a.son('clic'); this.preparerPseudo(); this.dessiner(); };
    $('b-deux-age-oui').onclick = repondre(true);
    $('b-deux-age-non').onclick = repondre(false);
    $('b-deux-autre-pseudo').onclick = () => { $('deux-pseudo').value = this.pseudoAuHasard(); this.dire(''); this.a.son('clic'); };
    $('b-deux-creer').onclick = () => this.creer();
    $('b-deux-rejoindre').onclick = () => this.rejoindre();
    $('deux-pseudo').oninput = () => this.dire('');
    $('deux-code').oninput = (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); this.dire(''); };
    $('deux-code').onkeydown = (e) => { if (e.key === 'Enter') this.rejoindre(); };
    $('b-deux-accepter').onclick = () => this.repondre('accepter');
    $('b-deux-refuser').onclick = () => this.repondre('refuser');
  }

  ouvrir() {
    this.couper();
    this.preparerPseudo();
    $('deux-code').value = '';
    this.dire('');
    $('deux').hidden = false;
    this.dessiner();
    this.a.son('clic');
  }

  fermer() {
    this.couper();
    $('deux').hidden = true;
    this.a.son('clic');
  }

  pseudoAuHasard() { return pseudoEnfant(Math.floor(Math.random() * 2 ** 31)); }

  preparerPseudo() {
    const p = this.a.progression(), champ = $('deux-pseudo');
    champ.value = p.enfant ? p.pseudoEnfant || this.pseudoAuHasard() : p.pseudo || '';
    champ.minLength = PSEUDO_MIN;
    champ.maxLength = PSEUDO_MAX;
  }

  dire(message) { $('deux-message').textContent = message; }

  dessiner() {
    const p = this.a.progression(), e = this.etape;
    $('deux-age').hidden = e !== 'entree' || !!p.ageRepondu;
    $('deux-entree').hidden = e !== 'entree' || !p.ageRepondu;
    $('deux-enfant').hidden = !p.enfant;
    $('b-deux-autre-pseudo').hidden = !p.enfant;
    $('deux-ouvert').hidden = e !== 'ouvert';
    $('deux-attente').hidden = e !== 'attente';
    $('deux-ensemble').hidden = e !== 'ensemble';
    $('deux-demande').hidden = !this.demande;
    $('deux-prudence').hidden = !p.enfant;
    $('deux-demande-texte').textContent = this.demande ? `« ${this.demande.pseudo} » veut jouer avec vous.` : '';
    $('deux-avec').textContent = e === 'ensemble' ? `Vous jouez avec « ${this.autre} ».` : '';
    $('b-deux-fermer').textContent = e === 'entree' ? 'Fermer' : 'Quitter';
  }

  /** Le pseudo tapé, ou null avec l'explication à l'écran. */
  pseudo() {
    const enfant = !!this.a.progression().enfant, p = $('deux-pseudo').value.trim();
    if (enfant ? pseudoEnfantEnvoyable(p) : pseudoValide(p)) return { pseudo: p, enfant };
    this.dire(`Le pseudo doit avoir de ${PSEUDO_MIN} à ${PSEUDO_MAX} caractères : lettres, chiffres, espaces ou tirets.`);
    return null;
  }

  creer() {
    const moi = this.pseudo();
    if (moi) this.connecter({ t: 'creer', ...moi });
  }

  rejoindre() {
    const moi = this.pseudo();
    if (!moi) return;
    const code = $('deux-code').value;
    if (code.length !== 4) return this.dire('Le code a 4 lettres.');
    this.connecter({ t: 'rejoindre', code, ...moi });
  }

  repondre(t) {
    if (!this.demande) return;
    this.envoyer({ t, n: this.demande.n });
    this.demande = null;
    this.dire('');
    this.dessiner();
    this.a.son('clic');
  }

  envoyer(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }

  /** Ferme la connexion et revient à l'écran d'entrée. */
  couper() {
    const ws = this.ws;
    this.ws = null;
    clearTimeout(this.minuteur);
    if (ws) ws.close();
    this.etape = 'entree';
    this.hote = false;
    this.autre = '';
    this.demande = null;
    $('b-deux-creer').disabled = $('b-deux-rejoindre').disabled = false;
  }

  connecter(premier) {
    this.couper();
    this.dire('Connexion…');
    this.a.son('clic');
    let ws;
    try {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/salon`);
    } catch {
      return this.dire(INDISPONIBLE);
    }
    this.ws = ws;
    $('b-deux-creer').disabled = $('b-deux-rejoindre').disabled = true;
    let ouverte = false;
    const finir = (message) => { this.couper(); this.dire(message); this.dessiner(); };
    this.minuteur = setTimeout(() => { if (this.ws === ws) finir(INDISPONIBLE); }, DELAI);
    ws.onopen = () => { if (this.ws === ws) { ouverte = true; this.envoyer(premier); } };
    ws.onclose = () => { if (this.ws === ws) finir(ouverte ? 'La connexion est coupée.' : INDISPONIBLE); };
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      clearTimeout(this.minuteur);
      this.recevoir(m, premier, finir);
    };
  }

  recevoir(m, premier, finir) {
    // Le serveur a accepté le pseudo : on le garde pour la prochaine fois.
    if (m.t === 'salon' || m.t === 'attente') this.a.retenir(premier.enfant ? { pseudoEnfant: premier.pseudo } : { pseudo: premier.pseudo });
    if (m.t === 'salon') {
      this.etape = 'ouvert'; this.hote = true;
      $('deux-code-salon').textContent = String(m.code).slice(0, 4);
      this.dire('');
    } else if (m.t === 'attente') {
      this.etape = 'attente';
      this.dire('');
    } else if (m.t === 'demande' && this.hote) {
      this.demande = { n: m.n, pseudo: texte(m.pseudo) };
      // Une demande peut en remplacer une autre sous le doigt : « Accepter » attend une seconde.
      $('b-deux-accepter').disabled = true;
      clearTimeout(this.delaiAccord);
      this.delaiAccord = setTimeout(() => { $('b-deux-accepter').disabled = false; }, 1000);
      this.dire('');
      this.a.son('piece');
    } else if (m.t === 'entre') {
      this.etape = 'ensemble'; this.autre = texte(m.autre); this.demande = null;
      this.dire('');
      this.a.son('piece');
    } else if (m.t === 'parti' && this.hote) {
      const qui = this.autre || this.demande?.pseudo || 'L’autre joueur';
      this.etape = 'ouvert'; this.autre = ''; this.demande = null;
      this.dire(`« ${qui} » est parti.`);
    } else if (m.t === 'refuse') {
      return finir('La demande a été refusée.');
    } else if (m.t === 'expire') {
      return finir('Pas de réponse : la demande a expiré.');
    } else if (m.t === 'expiree' && this.hote) {
      this.demande = null;
      this.dire('La demande a expiré.');
    } else if (m.t === 'personne') {
      return finir('Personne n’est venu : créez une nouvelle partie.');
    } else if (m.t === 'epuise') {
      return finir('Trois demandes sans accord : cette partie est fermée. Créez-en une nouvelle pour avoir un autre code.');
    } else if (m.t === 'ferme') {
      return finir('La partie a été quittée par son créateur.');
    } else if (m.t === 'erreur') {
      return finir(typeof m.erreur === 'string' ? m.erreur : INDISPONIBLE);
    }
    this.dessiner();
  }
}
