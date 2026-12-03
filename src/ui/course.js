// Écran de la course en différé (spec 026, lot 7) : lire le code d'un ami, bandeau du fantôme, verdict et code à la
// fin. Les règles sont dans src/sim/course.js.
import { courseDe, codeCourse, lireCourse, fantomeA, verdict } from '../sim/course.js';
import { DIFFICULTES } from '../data/difficultes.js';
import { MUTATEURS } from '../data/mutateurs.js';

const $ = (id) => document.getElementById(id);
const NOMS = { prairie: 'Prairie', desert: 'Désert', montagne: 'Montagne' };
const VERDICTS = { gagne: 'Tu bats le fantôme !', perd: 'Le fantôme gagne.', egalite: 'Égalité avec le fantôme !' };
const pluriel = (n, mot) => `${n} ${mot}${n > 1 && mot !== 'à terre' ? 's' : ''}`;

/** La course lue, en une phrase : où elle se joue et ce qu'il faut battre. */
function resume(c) {
  const lieu = c.type === 'defi' ? `Défi de la semaine ${Number(c.semaine.slice(6))} (${c.semaine.slice(0, 4)})`
    : c.type === 'labyrinthe' ? `Labyrinthe n° ${c.graine}, course de ${c.nbVagues} vagues`
      : `Carte n° ${c.graine} · ${NOMS[c.theme]} · ${c.nbVagues} vagues`;
  const reglages = [c.type === 'defi' ? null : DIFFICULTES[c.difficulte].nom, ...c.mutateurs.map((m) => MUTATEURS[m].nom)].filter(Boolean);
  const f = c.fin;
  const a = c.type === 'labyrinthe' ? `${pluriel(f.aTerre, 'à terre')}, ${pluriel(f.vies, 'vie')}`
    : f.victoire ? `victoire avec ${pluriel(f.vies, 'vie')}` : `défaite à la vague ${f.vague}`;
  return `${[lieu, ...reglages].join(' · ')}. À battre : ${a}.`;
}

export class CourseUi {
  /** `actions` : jouer(course), son(nom). */
  constructor(actions) {
    this.a = actions;
    this.texte = null;
    let lue = null;
    const dire = (texte, erreur = false) => { $('course-resume').textContent = texte; $('course-resume').classList.toggle('erreur', erreur); };
    $('b-course').onclick = () => { $('course-code').value = ''; lue = null; dire(''); $('b-course-jouer').hidden = true; $('course').hidden = false; this.a.son('clic'); };
    $('b-course-fermer').onclick = () => { $('course').hidden = true; this.a.son('clic'); };
    const lire = () => {
      const r = lireCourse($('course-code').value);
      lue = r.ok ? r.course : null;
      $('b-course-jouer').hidden = !r.ok;
      dire(r.ok ? resume(r.course) : 'Code illisible : vérifiez qu’il est recopié en entier, sans faute.', !r.ok);
      this.a.son(r.ok ? 'clic' : 'erreur');
    };
    $('b-course-lire').onclick = lire;
    $('course-code').onkeydown = (e) => { if (e.key === 'Enter') lire(); };
    $('course-code').oninput = () => { lue = null; $('b-course-jouer').hidden = true; dire(''); };
    $('b-course-jouer').onclick = () => { if (!lue) return; $('course').hidden = true; this.a.jouer(lue); };
    $('b-defier').onclick = () => { $('fin-code').hidden = false; $('b-defier').hidden = true; $('code-course').select(); this.a.son('clic'); };
    $('code-course').onfocus = (e) => e.target.select();
    $('b-course-copier').onclick = async () => {
      const champ = $('code-course');
      try { await navigator.clipboard.writeText(champ.value); } catch { champ.select(); document.execCommand?.('copy'); }
      $('b-course-copier').textContent = 'Copié !';
      setTimeout(() => { $('b-course-copier').textContent = 'Copier'; }, 1500);
    };
  }

  /** Écran de fin : le verdict contre le fantôme et, si la partie s'y prête (`offrir`), « Défier un ami ». */
  fin(s, offrir) {
    const v = verdict(s), c = offrir ? courseDe(s) : null;
    $('fin-course').hidden = !v && !c;
    $('fin-verdict').hidden = !v;
    $('fin-verdict').textContent = v ? VERDICTS[v] : '';
    $('b-defier').hidden = !c;
    $('fin-code').hidden = true;
    $('code-course').value = c ? codeCourse(c) : '';
  }

  /** Bandeau « Fantôme : vague 7 · 14 vies », appelé à chaque image. */
  maj(s) {
    let texte = '';
    if (s && s.fantome && !s.fin) {
      const f = fantomeA(s.fantome, s.temps), laby = !!s.labyrinthe;
      const compte = laby ? pluriel(f.aTerre, 'à terre') : pluriel(f.vies ?? s.viesDepart, 'vie');
      const etat = f.termine ? (laby ? 'arrivé' : f.victoire ? 'victoire' : `tombé vague ${f.vague}`) : f.vague ? `vague ${f.vague}` : 'se prépare';
      texte = `Fantôme : ${etat} · ${compte}${laby ? ` (vous : ${s.abattus})` : ''}`;
    }
    if (texte === this.texte) return;
    this.texte = texte;
    $('fantome').textContent = texte;
    $('fantome').hidden = !texte;
  }
}
