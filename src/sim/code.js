// Outils des codes à copier-coller (carte « TDM1- », course « TDC1- ») : base64url et somme de contrôle. Pur.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Deux octets qui repèrent une faute de recopie. */
export function somme(octets) {
  let a = 1, b = 7;
  for (const o of octets) { a = (a + o) % 251; b = (b + a) % 251; }
  return [a, b];
}

export function enBase64(octets) {
  let s = '', reste = 0, bits = 0;
  for (const o of octets) {
    reste = (reste << 8) | o; bits += 8;
    while (bits >= 6) { bits -= 6; s += B64[(reste >> bits) & 63]; }
    reste &= (1 << bits) - 1;
  }
  return bits ? s + B64[(reste << (6 - bits)) & 63] : s;
}

function deBase64(texte) {
  const octets = [];
  let reste = 0, bits = 0;
  for (const ch of texte) {
    const v = B64.indexOf(ch);
    if (v < 0) return null;
    reste = (reste << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; octets.push((reste >> bits) & 255); }
    reste &= (1 << bits) - 1;
  }
  return octets;
}

/** Code complet : préfixe, contenu et somme de contrôle. */
export const ecrireCode = (prefixe, octets) => prefixe + enBase64([...octets, ...somme(octets)]);

/** Contenu d'un code collé (espaces tolérés), ou null s'il est abîmé. */
export function ouvrirCode(prefixe, texte, longueurMax) {
  if (typeof texte !== 'string' || texte.length > longueurMax) return null;
  const t = texte.replace(/\s/g, '');
  if (t.slice(0, prefixe.length).toUpperCase() !== prefixe) return null;
  const octets = deBase64(t.slice(prefixe.length));
  if (!octets || octets.length < 3) return null;
  const corps = octets.slice(0, -2), [a, b] = somme(corps);
  return octets[octets.length - 2] === a && octets[octets.length - 1] === b ? corps : null;
}
