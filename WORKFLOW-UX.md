# WORKFLOW-UX.md — Conception détaillée du parcours journalier

> Complète `DESIGN.md` (palette, typo, principes généraux). Ce fichier détaille **ce que chaque écran doit faire, montrer, et cacher**, étape par étape, pour que le workflow journalier soit rapide et sans ambiguïté à utiliser chaque soir.

## Principe directeur

L'utilisateur fait cette séquence **chaque soir, sous fatigue, avec de l'argent réel en jeu**. Chaque écran ne doit poser qu'une seule question à la fois et ne doit jamais faire deviner où on en est ni ce qu'il faut faire ensuite. La barre de progression (Achats → Inventaire → Dépenses → Résumé) doit toujours être visible pour répondre à "où je suis" et "qu'est-ce qui reste".

## Règle commune à tous les écrans du workflow

- **Jamais plus d'une action principale visible** à la fois (le bouton qui fait avancer). Toute action destructrice ou de retour reste visuellement secondaire (texte simple, pas un bouton plein).
- **Pas de scroll caché qui cache une info nécessaire** : si la liste de produits est longue, on groupe/filtre, on ne fait jamais deviner qu'il faut scroller pour voir un produit important.
- **Toujours afficher un sous-total qui se mnet à jour en direct**, pas seulement à la fin — l'utilisateur doit voir l'effet de chaque saisie immédiatement, jamais après une validation.
- **Distinction Stock (vert) / Tsaky (terracotta) visible sur chaque ligne concernée**, même dans les écrans qui mélangent les deux (dépenses, résumé).

---

## Étape 1 — Début de journée

**Question posée à l'utilisateur : "Quelle journée commence, et comment veux-tu compter les ventes aujourd'hui ?"**

- Date pré-remplie (aujourd'hui), modifiable seulement si nécessaire (rare).
- Choix de méthode d'inventaire (comptage manuel / saisie directe) présenté comme **deux cartes cliquables avec une phrase d'explication courte sous chacune**, pas un simple menu déroulant — c'est un choix qui change tout le reste du parcours, il doit être visible et compris, pas juste sélectionné.
- Pas de retour en arrière possible depuis cet écran (rien à annuler encore).

## Étape 2 — Achats (entrées)

**Question posée : "Qu'est-ce qui est entré dans le magasin aujourd'hui ?"**

- Deux listes clairement séparées visuellement : **Stock** et **Tsaky** (jamais mélangées dans une même liste, même si l'action — ajouter une quantité — est identique).
- Pour chaque produit existant : un champ de saisie de quantité ajoutée, avec le stock actuel affiché en regard ("Stock actuel : 5 → +20 = 25") pour que l'effet soit visible avant validation.
- Ajout d'un nouveau produit (Atody, etc.) : un lien discret "+ Ajouter un produit" en bas de chaque liste, pas un bouton imposant — c'est une action occasionnelle, pas la norme.
- Les produits à quantité nulle/non touchés ne doivent pas être mis en avant : ce n'est pas une erreur, juste rien à signaler.

## Étape 3 — Inventaire

**Question posée : dépend de la méthode choisie à l'étape 1.**

### Si comptage manuel
- Une ligne par produit avec : nom, **quantité disponible avant inventaire** (info, pas modifiable), et un champ "Quantité restante" à saisir.
- Si le champ est laissé vide → afficher discrètement "Inchangé, aucune vente" en regard, pas une erreur ni un avertissement. C'est un cas normal et fréquent.
- Dès qu'une valeur est saisie, afficher en direct la vente calculée et son montant juste à côté de la ligne ("→ 22 vendus, 99 000 Ar"), pas seulement dans un total caché plus bas.

### Si saisie directe
- Une ligne par produit avec : nom, prix unitaire, et un champ "Quantité vendue" à saisir directement.
- Même logique d'affichage immédiat du montant par ligne.

### Dans les deux cas
- Un sous-total "Total ventes Stock" et "Total ventes Tsaky" toujours visible en bas de chaque liste, mis à jour en direct à chaque saisie.

## Étape 4 — Dépenses

**Question posée : "Qu'est-ce qui est sorti du magasin sans être vendu ?"**

- Un seul formulaire d'ajout à la fois, avec un choix clair en haut : **Argent** ou **Produit** (deux boutons-toggle, pas un menu déroulant cliché).
- Si "Produit" est choisi : sélection du produit (avec son badge Stock/Tsaky visible dans la liste de sélection) puis quantité — le montant équivalent se calcule et s'affiche automatiquement, pas besoin de le saisir à la main.
- Case à cocher claire "Dépense hors-jour" (achat pour demain, frais annexe) avec une micro-explication en infobulle ou sous-texte, pour ne jamais laisser l'utilisateur deviner ce que ça veut dire.
- Liste des dépenses déjà ajoutées affichée immédiatement en dessous du formulaire, modifiable/supprimable avant validation finale de l'étape.

## Étape 5 — Résumé & Clôture

**Voir `DESIGN.md` section 5 — c'est l'écran signature.** Précisions supplémentaires :

- Cet écran doit pouvoir être atteint et compris **même sans avoir tout lu** : quelqu'un de fatigué doit comprendre en un coup d'œil "voilà ce que je devrais avoir, voilà ce que j'ai vraiment, voilà la différence."
- Le détail (ventes stock, ventes tsaky, dépenses) reste visible et dépliable, mais ne doit jamais être ce qu'on regarde en premier — le regard va d'abord au montant théorique, puis au champ de saisie, puis à l'écart.
- Le bouton "Clôturer la journée" doit être désactivé/grisé tant que le champ "argent compté" n'est pas rempli — on ne peut pas clôturer sans avoir compté la caisse.
- Avant la clôture définitive (action irréversible : reset du tsaky), une seule confirmation simple, qui dit concrètement ce qui va se passer : *"La journée sera clôturée et les quantités de tsaky repartiront à zéro pour demain. Continuer ?"* — jamais juste "Êtes-vous sûr ?".

---

## Ce qui ne doit JAMAIS arriver dans ce workflow

- Un écran qui demande de remplir plusieurs choses sans dire pourquoi ni montrer l'effet immédiat.
- Une étape qu'on peut valider "par erreur" sans voir de récapitulatif avant.
- Un montant calculé qui n'apparaît qu'à la toute fin, sans jamais avoir été visible avant.
- Deux boutons d'apparence égale alors qu'un seul est l'action principale attendue.
- Du texte technique de base de données (statut, magasin_id, produit_cible) visible à l'écran — toujours du vocabulaire métier.
