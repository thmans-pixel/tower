// Mutateurs (spec 026, lot 5) : cases à cocher en campagne et sur les cartes aléatoires, chacun avec un bonus de score.
export const MUTATEURS = {
  rapides: { nom: 'Ennemis rapides', effet: 'Les ennemis vont 30 % plus vite.', bonus: 20, vitesse: 1.3 },
  sansRevente: { nom: 'Sans revente', effet: 'Impossible de vendre une tour.', bonus: 15 },
  brouillard: { nom: 'Brouillard', effet: 'La portée des tours est réduite de 20 %.', bonus: 20, portee: 0.8 },
  boss: { nom: 'Boss toutes les 5 vagues', effet: 'Un Ogre chef de guerre en plus à chaque 5e vague.', bonus: 25, bossTous: 5 },
  moitie: { nom: 'Or ÷ 2, vies × 2', effet: 'Deux fois moins d’or (départ, monstres, bonus), deux fois plus de vies.', bonus: 10, or: 0.5, vies: 2 },
  budget: { nom: 'Budget fixe', effet: 'Un gros pécule au départ, puis plus aucun revenu. La revente reste permise.', bonus: 30, orDepart: 20 },
};
export const ORDRE_MUTATEURS = Object.keys(MUTATEURS);

/** Liste propre : noms connus, sans doublon, dans l'ordre du tableau. */
export const filtrerMutateurs = (liste) => ORDRE_MUTATEURS.filter((m) => Array.isArray(liste) && liste.includes(m));

export const bonusMutateurs = (liste) => filtrerMutateurs(liste).reduce((a, m) => a + MUTATEURS[m].bonus, 0);
