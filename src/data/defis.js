// Règles du défi de la semaine (spec 026, lot 6). Le tirage est dans src/sim/defi.js.
export const DEFI = {
  difficulte: 'normal',
  vagues: 20,
  themes: ['prairie', 'desert', 'montagne'],   // à tour de rôle, une semaine chacun
  piliers: ['mage', 'tempete'],                // toujours l'une des deux : elle touche les volants et voit les spectres
  incompatibles: [['moitie', 'budget']],
  sansBudget: ['tresor'],                      // la Tour d'or ne verse rien en Budget fixe : jamais proposée avec
  pointsParVague: 100,
};
