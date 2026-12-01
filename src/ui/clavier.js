// Raccourcis par position de touche (spec 007, 026) : la rangée du haut choisit les tours (1 à 9, puis 0 pour la dixième),
// que le clavier soit AZERTY (& é " ' ( - è _ ç à) ou QWERTY, avec ou sans Maj ; le pavé numérique aussi.
// Les pouvoirs gardent leurs lettres (M, R) et le Mur du labyrinthe est sur B.
export const TOUCHES_AZERTY = ['&', 'é', '"', "'", '(', '-', 'è', '_', 'ç', 'à'];

/** Rang 1 à 10 de la touche (position sur la rangée du haut ou pavé numérique ; le 0 est le rang 10), ou 0. */
export function rangDeTouche(e) {
  const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code || '');
  if (!m) return 0;
  return m[1] === '0' ? 10 : Number(m[1]);
}

/** Étiquette affichée pour le rang n : « & 1 », « à 0 ». */
export const etiquetteRang = (n) => `${TOUCHES_AZERTY[n - 1]} ${n % 10}`;
