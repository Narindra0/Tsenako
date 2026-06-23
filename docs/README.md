# Gestion Épicerie & Bar — Madagascar

Application web de gestion pour petites épiceries/bars locaux (marché local) à Madagascar. Elle permet de gérer le stock, les ventes journalières, les dépenses, et de calculer automatiquement la recette de chaque journée — pour un ou plusieurs magasins.

## 🎯 Objectif

Remplacer le suivi manuel (cahier, calculs à la main) par un système numérique simple, visuel et fiable, pour suivre :

- Le **stock permanent** (produits qui durent : boissons, snacks emballés, etc.)
- Le **tsaky** (plats cuisinés du jour : akoho, catless, nem... — remis à zéro chaque jour)
- Les **dépenses** (en argent ou en produits prélevés du stock)
- La **recette du jour** (calculée automatiquement)
- L'**écart de caisse** (bonus ou manque, par rapport à l'argent réellement compté)
- Le suivi **multi-magasins** (magasin A, B, etc.)

## ✨ Fonctionnalités principales

| Fonctionnalité | Description |
|---|---|
| Gestion du stock | Ajout, consultation, mise à jour des produits permanents |
| Gestion du tsaky | Produits journaliers, remis à zéro chaque soir |
| Inventaire flexible | Au choix : comptage manuel (méthode 1) ou saisie directe des ventes (méthode 2) |
| Dépenses | Suivi des dépenses en argent et en produits (avec déduction automatique du stock) |
| Dépenses hors-jour | Achats du soir pour le lendemain, frais annexes (bus, etc.) |
| Calcul automatique | Recette théorique du jour, écart de caisse (bonus/manque) |
| Historique | Toutes les journées sont sauvegardées pour un récap mensuel |
| Multi-magasins | Toutes les données sont rattachées à un magasin (A, B, ...) |
| Ajout libre de produits | Possibilité d'ajouter un nouveau produit à tout moment |

## 🧱 Concepts clés

- **Stock** : produits durables (nom, prix unitaire, quantité en stock)
- **Tsaky** : produits cuisinés journaliers (nom, prix unitaire, quantité du jour — reset quotidien)
- **Journée (clôture)** : l'unité de travail centrale. Une journée regroupe les achats, l'inventaire, les dépenses, la recette et l'écart de caisse.
- **Magasin** : chaque donnée (stock, tsaky, journée, dépense) appartient à un magasin précis.

## 🖥️ Plateforme

Application **web**, utilisable depuis un navigateur (ordinateur ou tablette), pensée pour être visuelle et simple à prendre en main, même pour un usage quotidien rapide en fin de journée.

## 📚 Documentation

Pour le détail complet du fonctionnement (workflow journalier, règles de calcul, modèle de données, cas particuliers), voir [`DOCUMENTATION.md`](./DOCUMENTATION.md).

## 📌 Statut du projet

📝 Phase de spécification — le fonctionnement métier est défini, l'implémentation technique reste à construire.
