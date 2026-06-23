# AGENTS.md — Contexte projet pour l'agent

> 📌 **Avant toute chose : lis entièrement `docs/README.md` et `docs/DOCUMENTATION.md`.**
> Ces deux fichiers décrivent le métier du projet (gestion d'une épicerie/bar à Madagascar : stock, tsaky, ventes, dépenses, recette, écart de caisse). Ne commence aucune implémentation sans les avoir comprises — toutes les règles de gestion (§6 de DOCUMENTATION.md) sont non négociables, on parle d'argent réel.

## 1. Résumé du projet

Application de gestion pour une petite épicerie/bar (ou plusieurs magasins). Fonctionnalités cœur :
- Gestion du **stock** permanent (produits qui durent)
- Gestion du **tsaky** (produits cuisinés journaliers, reset chaque soir)
- **Inventaire journalier** (deux méthodes au choix : comptage manuel ou saisie directe des ventes)
- **Dépenses** (argent ou produit, avec déduction automatique du stock pour les dépenses produit)
- Calcul automatique de la **recette théorique** et de l'**écart de caisse** (bonus/manque)
- Historique des journées + récap mensuel manuel
- Support **multi-magasins** (toutes les données rattachées à un `magasin_id`)

## 2. Stack technique (déjà décidée — ne pas changer sans demander)

| Couche | Choix | Pourquoi |
|---|---|---|
| Frontend | **React** (JavaScript, pas TS) | Simplicité, rapidité de dev pour l'UI |
| Backend | **Node.js + Express** (TypeScript) | Sécurité de typage sur la logique financière (calculs sensibles) |
| Base de données | **SQLite3** | Embarquée, fichier local, parfaite pour le offline |
| Mode de fonctionnement | **100% offline** | Aucun appel réseau externe requis. Le serveur Express tourne en local (`localhost`), le frontend React l'appelle en local. Pas de dépendance cloud. |
| Architecture | **Monorepo** | `/client` (React) et `/server` (Express + TS + SQLite) dans un seul dépôt |
| Démarrage | **Script unique** | Une seule commande (`npm run start` à la racine, ou script `.sh`/`.bat`) qui lance le serveur ET ouvre le navigateur sur l'app |

### Pourquoi TypeScript côté serveur seulement ?
Les calculs (recette, ventes, dépenses, écart de caisse) manipulent de l'argent réel — TypeScript réduit les erreurs de type (ex: confondre une quantité et un montant) à la compilation. Le frontend reste en JS pur pour rester simple et rapide à développer ; il ne fait qu'afficher/saisir des données, sans logique financière critique (tous les calculs sensibles doivent se faire **côté serveur**, jamais côté client).

## 3. Structure du dépôt

```
epicerie-app/
├── AGENTS.md                 ← ce fichier
├── docs/
│   ├── README.md             ← vue d'ensemble du projet (métier)
│   └── DOCUMENTATION.md      ← spécifications complètes (métier + règles de gestion)
├── server/                   ← backend Node.js + Express + TypeScript
│   ├── src/
│   │   ├── db/
│   │   │   ├── migrations/   ← scripts de création/évolution du schéma SQLite
│   │   │   └── (connexion SQLite, init du fichier .db)
│   │   ├── models/           ← définitions des entités (Magasin, ProduitStock, ProduitTsaky, Journee, Depense...)
│   │   ├── routes/           ← endpoints API Express (ex: /api/stock, /api/tsaky, /api/journees, /api/depenses)
│   │   ├── services/         ← logique métier (calcul de vente, calcul de recette, calcul d'écart, reset du tsaky)
│   │   └── utils/            ← fonctions utilitaires
│   └── (package.json, tsconfig.json, etc. à créer)
├── client/                    ← frontend React
│   └── src/
│       ├── components/        ← composants réutilisables (formulaires, tableaux, etc.)
│       ├── pages/              ← écrans (Stock, Tsaky, Inventaire, Dépenses, Résumé du jour, Récap mensuel)
│       ├── services/           ← appels API vers le serveur local
│       ├── hooks/               ← hooks React custom
│       ├── utils/                ← fonctions utilitaires front
│       └── assets/                ← images, icônes, etc.
└── (scripts de démarrage à la racine)
```

## 4. Règles non négociables pour l'agent

1. **Tous les calculs financiers (ventes, dépenses, recette, écart) se font côté serveur (TypeScript), jamais côté client.** Le frontend affiche des résultats, il ne les calcule pas lui-même.
2. **Aucune donnée ne doit transiter par un service externe / API tierce.** Le projet doit fonctionner sans connexion internet, du début à la fin.
3. **Respecter scrupuleusement le modèle de données et les règles de gestion** décrites dans `docs/DOCUMENTATION.md` (sections 2 à 6), notamment :
   - Le tsaky repart à 0 chaque soir, le stock jamais.
   - Une dépense de type "produit" déduit automatiquement le stock/tsaky concerné.
   - Le "skip" en méthode de comptage manuel = aucune vente, pas une valeur inconnue.
   - L'écart de caisse est **global** (pas séparé stock/tsaky).
   - Toute donnée est rattachée à un `magasin_id`.
4. **Pas de perte de données** : toute opération de clôture de journée doit être validée explicitement par l'utilisateur avant d'appliquer les changements définitifs (notamment le reset du tsaky).
5. **Avant d'écrire du code**, consulter les skills disponibles pertinents (ex: structure de projet Node/Express, bonnes pratiques SQLite, conventions React) si disponibles dans l'environnement.
6. **Ne pas introduire de dépendance nécessitant un compte/clé API externe** (pas d'auth cloud, pas de service de paiement, etc.) — tout doit rester autonome et local.

## 5. Étapes de mise en place suggérées (à confirmer avec l'utilisateur avant d'avancer trop loin)

1. Initialiser `server/` (package.json, TypeScript, Express, better-sqlite3 ou équivalent, structure de migration SQLite)
2. Définir le schéma SQLite complet (tables : magasins, produits_stock, produits_tsaky, journees, lignes_vente_stock, lignes_vente_tsaky, depenses)
3. Initialiser `client/` (React, configuration de build simple — ex: Vite)
4. Construire les routes API de base (CRUD stock/tsaky, création de journée, calculs)
5. Construire les écrans principaux côté React (en suivant le workflow journalier décrit dans la doc : achats → inventaire → dépenses → résumé/clôture)
6. Ajouter le script de démarrage unique (lance le serveur + ouvre le navigateur)

## 6. Contact / clarification

Si une règle métier semble ambiguë ou manquante dans `docs/DOCUMENTATION.md`, **ne pas improviser une solution sur un sujet financier** — poser la question avant d'implémenter.
