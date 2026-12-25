# Tâches de Les Tours du Royaume

Feuille de route lue par la page Projets de Rick. Une tâche faite : remplacer `[ ]` par `[x]`. Priorité : **P1** maintenant, **P2** ensuite, **P3** plus tard. Ne pas modifier ni dupliquer l'identifiant en fin de ligne (`<!-- … -->`). Une tâche **Terrain** ou **Décision** revient à Thibault.

## 0. Coopération à deux

Maintenant · environ 8 j · **Fini quand** : la spec 027 est livrée.

- [ ] **Mettre en ligne et essayer les lots 1 et 2 sur deux appareils** — Terrain · `tower` · 0,5 j · P1 <!-- p0-essai-coop -->  
  Critères 1 et 5 de la spec 027 ; installer le service des salons.
- [ ] **Lot 3 : chacun sa bourse** — Code · `tower` · 1,5 j · P1 <!-- p0-coop-lot3 -->  
  Spec 027, critères 8 à 10, avec un test pour chacun.
- [ ] **Lot 4 : coupure, retour et continuer seul** — Code · `tower` · 2 j · P1 <!-- p0-coop-lot4 -->  
  Spec 027, critère 11.
- [ ] **Lot 5 : les autres modes à deux** — Code · `tower` · 2 j · P2 <!-- p0-coop-lot5 -->  
  Spec 027, critère 12 : infini, boss rush, mutateurs, cartes dessinées, défi, labyrinthe.
- [ ] **Lot 6 : progression des deux joueurs et hall « à deux »** — Code · `tower` · 2 j · P2 <!-- p0-coop-lot6 -->  
  Spec 027, critères 13 à 16. Relecture gardien-enfants.

## 1. Finir les modes

Ensuite · environ 0,6 j · **Fini quand** : les specs 016 et 026 sont livrées.

- [ ] **Essayer les modes à la main** — Terrain · `tower` · 0,5 j · P2 <!-- p1-essai-modes -->  
  Spec 026, critères 14, 20, 20b et 34 : touches 9 et 0, pouvoirs de tour, code de carte entre deux appareils, boss rush entier.
- [ ] **Décider du critère 19 du labyrinthe** — Décision · `tower` · 0,1 j · P3 <!-- p1-labyrinthe-19 -->  
  Le joueur automatique ne profite pas de ses murs : accepter et le noter, ou retoucher les chiffres.

## 2. Hébergement

Ensuite · environ 0,3 j · **Fini quand** : le jeu s'installe ailleurs que sur un seul serveur.

- [ ] **Lancer les tests à chaque PR sur GitHub** — Code · `tower` · 0,3 j · P2 <!-- p2-ci -->  
  npm test, sans dépendance. Aucun test automatique sur GitHub aujourd'hui.
