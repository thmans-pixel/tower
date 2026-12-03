// Boss rush (spec 026, lot 8) : chiffres. Chaque manche = une escorte tirée des vagues générées et un ou plusieurs Ogres.
export const BOSS_RUSH = {
  manches: 10,
  compte: 25,                 // secondes entre deux manches, quelle que soit la difficulté
  or: 4,                      // or de départ × (spec : 2 au départ, trop court face au premier Ogre ; réglé avec le joueur automatique)
  ogres: { 5: 2, 10: 3 },     // Ogres de la manche (1 ailleurs)
  pvOgre: 0.25,               // PV d'un Ogre × (1 + 0,25 × manche), à la place du renfort habituel des vagues
  graines: { prairie: 101, desert: 202, montagne: 303 },   // escorte : toujours la même suite sur une carte
  escorte: { base: 3, pas: 2, taille: 0.6 },   // manche n : vague générée n° base + pas × n, effectifs × taille
};
