# Documentation technique — Gestion Épicerie & Bar

## 1. Contexte et objectif

Ce programme sert à gérer une petite épicerie/bar local à Madagascar. Chaque soir, le gérant met à jour la base avec :

- les produits achetés (entrées de stock),
- les ventes de la journée (via inventaire),
- les dépenses,
- et obtient en retour la **recette du jour** ainsi que l'**écart de caisse**.

Le système doit être **fiable** (on parle d'argent, donc pas d'approximation), **visuel** (simple à utiliser au quotidien), et **multi-magasins**.

---

## 2. Concepts et entités

### 2.1 Magasin

Chaque magasin est identifié (ex : Magasin A, Magasin B). Toutes les autres entités (stock, tsaky, journée, dépense) sont rattachées à un `magasin_id`.

### 2.2 Produit de Stock (permanent)

Produits qui durent dans le temps (boissons, snacks emballés, etc.).

| Champ | Type | Description |
|---|---|---|
| id | identifiant | Unique |
| magasin_id | identifiant | Magasin propriétaire |
| nom | texte | Ex : "THB GM", "Presto", "Bonbon Anglais (BBA)" |
| prix_unitaire | nombre | Ex : 4500 (Ar) |
| quantite_stock | nombre | Quantité actuellement disponible |

Le stock se met à jour par :
- **Entrée** : achat de nouveaux produits (ajoute à `quantite_stock`)
- **Sortie** : vente (calculée via inventaire) ou dépense en produit (déduction directe)

Un nouveau produit peut être ajouté à tout moment, librement (ex : ajouter "Atody" qui n'existait pas avant).

### 2.3 Produit Tsaky (journalier)

Produits cuisinés, préparés chaque jour, remis à zéro chaque soir après clôture.

| Champ | Type | Description |
|---|---|---|
| id | identifiant | Unique |
| magasin_id | identifiant | Magasin propriétaire |
| nom | texte | Ex : "Akoho", "Catless", "Nem", "Henabolina" |
| prix_unitaire | nombre | Prix de vente unitaire du jour |
| quantite_jour | nombre | Quantité préparée/disponible aujourd'hui |

> ⚠️ Différence clé avec le Stock : la quantité de tsaky repart de **0** chaque jour (on ne garde pas un solde permanent), contrairement au stock qui s'accumule dans le temps.

### 2.4 Journée (clôture journalière)

L'entité centrale. Une **journée** représente la clôture d'une journée de vente pour un magasin donné.

| Champ | Type | Description |
|---|---|---|
| id | identifiant | Unique |
| magasin_id | identifiant | Magasin concerné |
| date | date | Jour de la clôture |
| methode_inventaire | enum | `comptage_manuel` ou `saisie_directe` |
| lignes_vente_stock | liste | Détail des ventes calculées pour le stock |
| lignes_vente_tsaky | liste | Détail des ventes calculées pour le tsaky |
| recette_theorique | nombre | Somme des ventes stock + tsaky, moins dépenses (voir §4) |
| depenses | liste | Dépenses du jour (voir 2.5) |
| argent_reel_compte | nombre | Montant compté physiquement par l'utilisateur |
| ecart | nombre | `argent_reel_compte - recette_theorique_nette` (bonus si positif, manque si négatif) |
| statut | enum | `en_cours` / `cloturee` |

### 2.5 Dépense

| Champ | Type | Description |
|---|---|---|
| id | identifiant | Unique |
| journee_id | identifiant | Journée à laquelle elle est rattachée |
| type | enum | `argent` ou `produit` |
| montant | nombre | Si type = `argent` : montant dépensé en Ar |
| produit_id / quantite | référence + nombre | Si type = `produit` : produit prélevé (stock ou tsaky) et quantité |
| hors_jour | booléen | `true` si c'est une dépense "hors du jour" (achat du soir pour demain, frais de bus, etc.) |
| libelle | texte | Description libre (ex : "Achat de Vary", "Frais de bus") |

> Note : une dépense de type `produit` **déduit automatiquement** la quantité correspondante du stock ou du tsaky concerné.
> Une dépense `hors_jour` est comptée dans la journée **en cours** (celle qu'on clôture ce soir), même si elle concerne un achat destiné au lendemain.

---

## 3. Workflow journalier (le soir)

Voici l'enchaînement complet d'une clôture de journée, dans l'ordre :

### Étape 1 — Saisie des achats du jour (entrées)

L'utilisateur saisit les produits achetés aujourd'hui, pour le **stock** et pour le **tsaky** séparément :

- Stock : ex. +20 "THB GM", +3 "Presto", +12 "BBA" → validation
- Tsaky : ex. +40 "Henabolina", +13 "Catless", +23 "Akoho" → validation

Ces quantités s'ajoutent respectivement à `quantite_stock` (qui cumule depuis la veille) et `quantite_jour` (qui partait de 0).

### Étape 2 — Inventaire (au choix libre, à chaque clôture)

**Méthode 1 — Comptage manuel**

L'utilisateur recompte physiquement ce qu'il reste pour chaque produit et saisit la quantité restante.

- Si l'utilisateur **ne touche pas** un produit (skip), le système considère que la quantité restante = quantité actuelle → **aucune vente** sur ce produit.
- Sinon : `vente = quantite_avant_inventaire - quantite_restante_saisie`

**Exemple (THB GM)** :
- Stock hier soir : 5
- Achat aujourd'hui : +20 → stock théorique avant inventaire = 25
- Compté ce soir : reste 3
- Vente = 25 − 3 = **22 unités**
- Montant = 22 × 4500 Ar = **99 000 Ar**

**Méthode 2 — Saisie directe des ventes**

L'utilisateur saisit directement le nombre d'unités vendues pour chaque produit (sans recompter le stock restant).

- `nouvelle_quantite = quantite_avant_inventaire - quantite_vendue_saisie`

**Exemple** : Vendu 22 "THB GM", 36 "Henabolina", 22 "Akoho" → le système déduit directement ces quantités et calcule le montant correspondant.

> Les deux méthodes peuvent être utilisées indifféremment à chaque clôture, au choix de l'utilisateur, et s'appliquent indépendamment au stock et au tsaky (on peut par ex. utiliser comptage manuel pour le stock et saisie directe pour le tsaky, ou la même méthode pour les deux).

Dans les deux cas, le résultat final est le même : une liste de ventes (produit, quantité vendue, prix unitaire, montant) pour le stock et pour le tsaky.

### Étape 3 — Saisie des dépenses

L'utilisateur saisit les dépenses du jour, qui peuvent être :

- **En argent** : ex. achat de "Vary" pour 15 000 Ar
- **En produit** : ex. prélèvement de 2 "Akoho" du tsaky (le système déduit automatiquement 2 unités d'Akoho du stock tsaky, et calcule le montant équivalent au prix unitaire)

### Étape 4 — Dépenses hors-jour

Dépenses additionnelles qui ne concernent pas directement la vente du jour, mais sont comptées dans la clôture en cours :

- Achats du soir destinés au lendemain (ex : achats de matières premières)
- Frais annexes (ex : frais de bus)

Ces dépenses sont ajoutées à la même liste de dépenses de la journée (avec le flag `hors_jour = true`), pour qu'on en garde une trace distincte si besoin de filtrage plus tard, mais elles comptent dans le total des dépenses du jour.

### Étape 5 — Calcul automatique

```
Recette brute = Σ(ventes stock) + Σ(ventes tsaky)
Total dépenses = Σ(dépenses argent) + Σ(dépenses produit, valorisées au prix unitaire)
Recette théorique nette = Recette brute − Total dépenses
```

### Étape 6 — Saisie de l'argent réel et calcul de l'écart

L'utilisateur compte l'argent physiquement présent en caisse et le saisit.

```
Écart = Argent réel compté − Recette théorique nette
```

- Écart > 0 → **Bonus** (il y a plus d'argent que prévu)
- Écart < 0 → **Manque**
- Écart = 0 → Compte exact

> L'écart est **global**, pour l'ensemble de la journée (stock + tsaky + dépenses confondus) — il n'y a qu'une seule caisse physique, donc une seule saisie d'argent réel et un seul écart calculé.

### Étape 7 — Clôture et remise à zéro

- La journée est enregistrée avec toutes ses données (date, magasin, ventes, dépenses, recette, écart).
- Le **tsaky** est remis à zéro (`quantite_jour = 0` pour tous les produits tsaky) pour repartir propre le lendemain.
- Le **stock** garde ses quantités restantes (il ne repart pas à zéro, contrairement au tsaky).

---

## 4. Ajout de nouveaux produits

À tout moment (typiquement lors de l'étape 1 — saisie des achats), l'utilisateur peut ajouter un produit qui n'existait pas encore en base, pour le stock comme pour le tsaky (ex : ajouter "Atody" pour la première fois). Le produit est alors créé avec sa quantité initiale et son prix.

---

## 5. Récapitulatif mensuel

Chaque mois (déclenché **manuellement** par l'utilisateur, pas automatique), le système doit pouvoir générer un récapitulatif basé sur l'historique des journées clôturées, incluant au minimum :

- Le total des recettes du mois
- Le total des dépenses du mois
- Le détail des plus grosses dépenses
- Le total des écarts (bonus/manques cumulés)

Filtrable par magasin.

---

## 6. Règles de gestion importantes (à ne jamais casser)

1. **Précision financière** : tous les calculs (ventes, dépenses, recette, écart) doivent être exacts — aucune approximation, aucun arrondi non maîtrisé.
2. **Reset quotidien du tsaky** : uniquement après clôture validée. Si la clôture échoue ou est annulée, le tsaky du jour ne doit pas être perdu.
3. **Stock jamais remis à zéro automatiquement** : seul le tsaky repart de 0 chaque jour.
4. **Skip = inchangé** : en méthode de comptage manuel, ne pas saisir une valeur signifie explicitement "pas de vente", pas "valeur inconnue".
5. **Déduction automatique** : une dépense de type produit doit toujours déduire la quantité correspondante du stock/tsaky concerné, en temps réel.
6. **Toute donnée est rattachée à un magasin** : aucune ambiguïté possible entre les données de différents magasins.
7. **Stabilité** : le système doit être robuste face aux mises à jour (pas de perte de données en cas d'erreur de saisie, possibilité de corriger avant validation finale).

---

## 7. Plateforme et expérience utilisateur

- **Type** : Application web (navigateur), utilisable sur ordinateur ou tablette.
- **Exigence visuelle** : interface simple et claire, pensée pour un usage rapide en fin de journée (peu de saisie manuelle complexe, étapes guidées : achats → inventaire → dépenses → résumé/clôture).
- **Fiabilité** : confirmation avant chaque validation définitive (notamment la clôture qui déclenche le reset du tsaky), pour éviter les erreurs irréversibles.

---

## 8. Modèle de données — résumé synthétique

```
Magasin
 ├── id, nom

ProduitStock (lié à Magasin)
 ├── id, magasin_id, nom, prix_unitaire, quantite_stock

ProduitTsaky (lié à Magasin)
 ├── id, magasin_id, nom, prix_unitaire, quantite_jour

Journee (lié à Magasin)
 ├── id, magasin_id, date, methode_inventaire, statut
 ├── recette_brute, total_depenses, recette_theorique_nette
 ├── argent_reel_compte, ecart
 ├── LigneVenteStock[] (produit_id, quantite_vendue, prix_unitaire, montant)
 ├── LigneVenteTsaky[] (produit_id, quantite_vendue, prix_unitaire, montant)
 └── Depense[] (type, montant ou produit_id+quantite, hors_jour, libelle)
```

---

## 9. Points encore ouverts (à discuter selon l'avancement du projet)

- Choix technique de l'implémentation (langage, framework, base de données) — non défini à ce stade.
- Gestion des utilisateurs/authentification (un seul utilisateur par magasin ? plusieurs employés ?).
- Format exact du récap mensuel (export PDF, affichage seul, etc.).
- Gestion des corrections après clôture (peut-on rouvrir une journée déjà clôturée ?).
