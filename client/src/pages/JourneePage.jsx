import { useState, useEffect, useCallback, useRef } from "react";
import * as api from "../services/api";
import Autocomplete from "../components/Autocomplete";
import useKeyBindings from "../hooks/useKeyBindings";

// ── Constantes ──────────────────────────────────────

const STEPS = ["Début", "Achats", "Inventaire", "Dépenses", "Résumé"];

const METHODES = [
  {
    value: "comptage_manuel",
    titre: "Comptage manuel",
    desc: "Vous recomptez ce qu'il reste de chaque produit. Bar-Ako calcule automatiquement ce qui a été vendu.",
    exemple: "Ex. : il reste 3 THB GM ce soir → vente calculée automatiquement.",
  },
  {
    value: "saisie_directe",
    titre: "Saisie directe",
    desc: "Vous savez déjà combien vous avez vendu de chaque produit, et vous le saisissez directement.",
    exemple: 'Ex. : vous saisissez "22 THB GM vendus" directement.',
  },
];

function formatAr(n) {
  if (n == null || isNaN(n)) return "—";
  return Number(n).toLocaleString() + " Ar";
}
function formatQte(n) {
  if (n == null || n === "" || isNaN(n)) return null;
  return Number(n);
}

// ── ConfirmDialog ───────────────────────────────────

function ConfirmDialog({ title, message, onConfirm, onCancel }) {
  return (
    <div className="confirm-overlay" onClick={onCancel}>
      <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="confirm-actions">
          <button className="btn btn-outline" onClick={onCancel}>Annuler</button>
          <button className="btn btn-primary" onClick={onConfirm}>Confirmer</button>
        </div>
      </div>
    </div>
  );
}

// ── ProgressBar (design REF) ────────────────────────

function ProgressBar({ step }) {
  return (
    <div className="progress">
      {STEPS.map((s, i) => (
        <span key={s} style={{ display: "contents" }}>
          {i > 0 && <span className="sep" />}
          <span className={`step-w ${step === i ? "active" : ""}`}>
            <span className="num">{i + 1}</span>
            <span className="label">{s}</span>
          </span>
        </span>
      ))}
    </div>
  );
}

// ── Ligne inventaire avec calcul en direct ──────────

function LigneInventaireComptage({ produit, quantiteAvant, value, onChange, inputRef, disabled, onKeyDown }) {
  const qteSaisie = formatQte(value);
  const isSaisi = value !== undefined && value !== "";

  let quantiteVendue = null;
  let montantVente = null;

  if (isSaisi && qteSaisie !== null && qteSaisie >= 0) {
    quantiteVendue = quantiteAvant - qteSaisie;
    if (quantiteVendue >= 0) {
      montantVente = quantiteVendue * produit.prix_unitaire;
    }
  }

  return (
    <tr className={disabled ? "quick-disabled-row" : ""}>
      <td style={{ fontWeight: 500 }}>{produit.nom}</td>
      <td className="mono">{formatAr(produit.prix_unitaire)}</td>
      <td className="mono">{quantiteAvant}</td>
      <td>
        <input
          ref={inputRef}
          type="number"
          min="0"
          step="any"
          className={`input-sm ${disabled ? "input-disabled" : ""}`}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={disabled}
          placeholder={disabled ? "—" : "Restant"}
          style={{ border: "1.5px solid #e4e0d6", borderRadius: "6px", padding: "6px 8px" }}
        />
      </td>
      <td className="mono" style={{ fontSize: "0.8rem" }}>
        {!isSaisi && (
          <span style={{ color: "#999", fontStyle: "italic" }}>Inchangé, aucune vente</span>
        )}
        {isSaisi && quantiteVendue !== null && quantiteVendue >= 0 && (
          <span style={{ color: "#2d5b4e" }}>
            → {quantiteVendue} vendus, {formatAr(montantVente)}
          </span>
        )}
        {isSaisi && quantiteVendue !== null && quantiteVendue < 0 && (
          <span style={{ color: "#a33b2b", fontSize: "0.75rem" }}>
            Erreur : plus de vendus que de disponibles
          </span>
        )}
      </td>
    </tr>
  );
}

// ── Ligne inventaire SAISIE DIRECTE (colonne Vendu + Montant) ──

function LigneInventaireDirecte({ produit, value, onChange }) {
  const qteSaisie = formatQte(value);
  const isSaisi = value !== undefined && value !== "";

  let montantVente = null;

  if (isSaisi && qteSaisie !== null && qteSaisie >= 0) {
    montantVente = qteSaisie * produit.prix_unitaire;
  }

  return (
    <tr>
      <td style={{ fontWeight: 500 }}>{produit.nom}</td>
      <td className="mono">{formatAr(produit.prix_unitaire)}</td>
      <td>
        <input
          type="number"
          min="0"
          step="any"
          className="input-sm"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          style={{ border: "1.5px solid #e4e0d6", borderRadius: "6px", padding: "6px 8px", width: "90px" }}
        />
      </td>
      <td className="mono" style={{ fontSize: "0.8rem", fontWeight: 600 }}>
        {isSaisi && montantVente !== null && (
          <span style={{ color: "#2d5b4e" }}>{formatAr(montantVente)}</span>
        )}
        {!isSaisi && <span style={{ color: "#999", fontStyle: "italic" }}>—</span>}
      </td>
    </tr>
  );
}

// ── Ligne inventaire pour produits VRAC (montant libre) ──

function LigneInventaireVrac({ produit, montant, onChange, inputRef, disabled, onKeyDown }) {
  const isSaisi = montant !== undefined && montant !== "" && Number(montant) > 0;

  return (
    <tr className={`inv-vrac-row ${disabled ? "quick-disabled-row" : ""}`}>
      <td style={{ fontWeight: 500 }}>
        {produit.nom}
        <span className="badge-vrac" style={{ marginLeft: "6px" }}>Vrac</span>
      </td>
      <td className="mono" style={{ color: "#8b6f47", fontStyle: "italic", fontSize: "0.8rem" }}>Libre</td>
      <td className="mono" style={{ color: "#8b6f47", fontStyle: "italic" }}>—</td>
      <td>
        <input
          ref={inputRef}
          type="number"
          min="0"
          className={`input-sm ${disabled ? "input-disabled" : ""}`}
          style={{ width: "120px", border: "1.5px solid #d4c8b0", borderRadius: "6px", padding: "6px 8px", background: "#fcf9f5" }}
          value={montant ?? ""}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={disabled}
          placeholder={disabled ? "—" : "Montant (Ar)"}
        />
      </td>
      <td className="mono" style={{ fontSize: "0.8rem" }}>
        {isSaisi ? (
          <span style={{ color: "#8b6f47", fontWeight: 600 }}>
            +{formatAr(Number(montant))}
          </span>
        ) : (
          <span style={{ color: "#999", fontStyle: "italic" }}>Aucun montant saisi</span>
        )}
      </td>
    </tr>
  );
}

// ── Ligne inventaire pour produits STOCK fractionnés (montant encaissé) ──

function LigneInventaireFractionne({ produit, montant, onChange, inputRef, disabled, onKeyDown }) {
  const isSaisi = montant !== undefined && montant !== "" && Number(montant) > 0;
  const unites = isSaisi ? Number(montant) / produit.prix_unitaire : null;
  const reste = isSaisi ? Number(montant) - unites * produit.prix_unitaire : null;

  return (
    <tr className={`inv-fractionne-row ${disabled ? "quick-disabled-row" : ""}`}>
      <td style={{ fontWeight: 500 }}>
        {produit.nom}
        <span className="badge-fractionne" style={{ marginLeft: "6px" }}>Fractionné</span>
      </td>
      <td className="mono">{produit.prix_unitaire ? formatAr(produit.prix_unitaire) : "—"}</td>
      <td className="mono">{produit.quantite_stock ?? "—"}</td>
      <td>
        <input
          ref={inputRef}
          type="number"
          min="0"
          className={`input-sm ${disabled ? "input-disabled" : ""}`}
          style={{ width: "120px", border: "1.5px solid #b0c8d4", borderRadius: "6px", padding: "6px 8px", background: "#f2f7fa" }}
          value={montant ?? ""}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={disabled}
          placeholder={disabled ? "—" : "Montant (Ar)"}
        />
      </td>
      <td className="mono" style={{ fontSize: "0.8rem" }}>
        {!isSaisi && <span style={{ color: "#999", fontStyle: "italic" }}>Saisissez le montant</span>}
        {isSaisi && unites !== null && (
          <span style={{ color: "#2d5b4e" }}>
            {formatAr(Number(montant))} → {unites} unité{unites > 1 ? "s" : ""} déduite{unites > 1 ? "s" : ""}
            {reste > 0 && <span style={{ color: "#888", display: "block", fontSize: "0.7rem" }}>Reste : {formatAr(reste)} (bonus)</span>}
          </span>
        )}
      </td>
    </tr>
  );
}

// ── Sous-total (en direct) ──────────────────────────

function SousTotal({ couleur, label, montant }) {
  return (
    <div
      style={{
        textAlign: "right",
        padding: "10px 14px",
        background: "#f5f4f0",
        borderRadius: "6px",
        fontSize: "14px",
        fontFamily: '"Fraunces", Georgia, serif',
        fontWeight: 700,
        color: couleur,
        marginBottom: "12px",
      }}
    >
      {label} : {formatAr(montant)}
    </div>
  );
}

// ── Composant principal ─────────────────────────────

export default function JourneePage() {
  // ── États fondamentaux ──────────────────────────
  const [magasinId, setMagasinId] = useState(null);
  const [magasinNom, setMagasinNom] = useState("");
  const [journee, setJournee] = useState(null);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [methode, setMethode] = useState("comptage_manuel");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // Produits (light — seulement pour les sélecteurs)
  const [stockList, setStockList] = useState([]);
  const [tsakyList, setTsakyList] = useState([]);

  // Achats — historique + formulaire
  const [achatsLogStock, setAchatsLogStock] = useState([]);
  const [achatsLogTsaky, setAchatsLogTsaky] = useState([]);
  const [achatStockProduitId, setAchatStockProduitId] = useState("");
  const [achatStockQte, setAchatStockQte] = useState("");
  const [achatTsakyProduitId, setAchatTsakyProduitId] = useState("");
  const [achatTsakyQte, setAchatTsakyQte] = useState("");
  const [showNewStock, setShowNewStock] = useState(false);
  const [showNewTsaky, setShowNewTsaky] = useState(false);
  const [newStockNom, setNewStockNom] = useState("");
  const [newStockPrix, setNewStockPrix] = useState("");
  const [newTsakyNom, setNewTsakyNom] = useState("");
  const [newTsakyPrix, setNewTsakyPrix] = useState("");

  // Inventaire
  const [invStock, setInvStock] = useState({});
  const [invTsaky, setInvTsaky] = useState({});
  const [invStockSaved, setInvStockSaved] = useState(false);
  const [invTsakySaved, setInvTsakySaved] = useState(false);

  // Ventes log (saisie directe)
  const [ventesLogStock, setVentesLogStock] = useState([]);
  const [ventesLogTsaky, setVentesLogTsaky] = useState([]);
  const [venteStockProduitId, setVenteStockProduitId] = useState("");
  const [venteStockQte, setVenteStockQte] = useState("");
  const [venteTsakyProduitId, setVenteTsakyProduitId] = useState("");
  const [venteTsakyQte, setVenteTsakyQte] = useState("");

  // Comptage manuel — mode "Rapide" séquentiel
  const [compMode, setCompMode] = useState(false);
  const [compIdx, setCompIdx] = useState(0);
  const compRefs = useRef({});

  // Focus automatique sur l'input actif en mode rapide
  useEffect(() => {
    if (!compMode) return;
    for (const id of Object.keys(compRefs.current)) {
      if (compRefs.current[id] && typeof compRefs.current[id].focus === "function") {
        compRefs.current[id].focus();
        break;
      }
    }
  }, [compMode, compIdx]);

  function avancerComptage(stockOuTsaky) {
    const produits = (stockOuTsaky === "stock" ? stockList : tsakyList).filter((p) =>
      stockOuTsaky === "stock" ? p.quantite_stock > 0 : (p.type === "vrac" || p.quantite_jour > 0)
    );
    const next = compIdx + 1;
    if (next < produits.length) {
      setCompIdx(next);
    } else {
      setCompMode(false);
      setCompIdx(0);
    }
  }

  // Dépenses
  const [depenses, setDepenses] = useState([]);
  const [depType, setDepType] = useState("argent");
  const [depMontant, setDepMontant] = useState("");
  const [depCible, setDepCible] = useState("stock");
  const [depProduitId, setDepProduitId] = useState("");
  const [depQte, setDepQte] = useState("");
  const [depLibelle, setDepLibelle] = useState("");
  const [depHorsJour, setDepHorsJour] = useState(false);
  const [depEnSuppression, setDepEnSuppression] = useState(null);

  // Clôture
  const [recette, setRecette] = useState(null);
  const [argentReel, setArgentReel] = useState("");
  const [cloturee, setCloturee] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showDetail, setShowDetail] = useState(false);

  // ── Hooks ───────────────────────────────────────

  useEffect(() => {
    const saved = localStorage.getItem("barako_magasin_id");
    if (saved) setMagasinId(Number(saved));
    const handler = (e) => setMagasinId(e.detail.id);
    window.addEventListener("magasin-change", handler);
    return () => window.removeEventListener("magasin-change", handler);
  }, []);

  useEffect(() => {
    if (!magasinId) return;
    api.magasins.getById(magasinId).then((m) => setMagasinNom(m.nom)).catch(() => {});
  }, [magasinId]);

  // Restore state from localStorage on mount
  useEffect(() => {
    if (!magasinId) return;
    const savedStep = localStorage.getItem(`barako_journee_step_${magasinId}`);
    const savedMethode = localStorage.getItem(`barako_journee_methode_${magasinId}`);
    const savedInvStock = localStorage.getItem(`barako_journee_invStock_${magasinId}`);
    const savedInvTsaky = localStorage.getItem(`barako_journee_invTsaky_${magasinId}`);
    const savedVentesLogStock = localStorage.getItem(`barako_journee_ventesLogStock_${magasinId}`);
    const savedVentesLogTsaky = localStorage.getItem(`barako_journee_ventesLogTsaky_${magasinId}`);
    const savedAchatsLogStock = localStorage.getItem(`barako_journee_achatsLogStock_${magasinId}`);
    const savedAchatsLogTsaky = localStorage.getItem(`barako_journee_achatsLogTsaky_${magasinId}`);
    const savedArgentReel = localStorage.getItem(`barako_journee_argentReel_${magasinId}`);

    if (savedStep) setStep(Number(savedStep));
    if (savedMethode) setMethode(savedMethode);
    if (savedInvStock) setInvStock(JSON.parse(savedInvStock));
    if (savedInvTsaky) setInvTsaky(JSON.parse(savedInvTsaky));
    if (savedVentesLogStock) setVentesLogStock(JSON.parse(savedVentesLogStock));
    if (savedVentesLogTsaky) setVentesLogTsaky(JSON.parse(savedVentesLogTsaky));
    if (savedAchatsLogStock) setAchatsLogStock(JSON.parse(savedAchatsLogStock));
    if (savedAchatsLogTsaky) setAchatsLogTsaky(JSON.parse(savedAchatsLogTsaky));
    if (savedArgentReel) setArgentReel(savedArgentReel);
  }, [magasinId]);

  // Persist state to localStorage
  useEffect(() => {
    if (!magasinId) return;
    localStorage.setItem(`barako_journee_step_${magasinId}`, step.toString());
    localStorage.setItem(`barako_journee_methode_${magasinId}`, methode);
    localStorage.setItem(`barako_journee_invStock_${magasinId}`, JSON.stringify(invStock));
    localStorage.setItem(`barako_journee_invTsaky_${magasinId}`, JSON.stringify(invTsaky));
    localStorage.setItem(`barako_journee_ventesLogStock_${magasinId}`, JSON.stringify(ventesLogStock));
    localStorage.setItem(`barako_journee_ventesLogTsaky_${magasinId}`, JSON.stringify(ventesLogTsaky));
    localStorage.setItem(`barako_journee_achatsLogStock_${magasinId}`, JSON.stringify(achatsLogStock));
    localStorage.setItem(`barako_journee_achatsLogTsaky_${magasinId}`, JSON.stringify(achatsLogTsaky));
    localStorage.setItem(`barako_journee_argentReel_${magasinId}`, argentReel);
  }, [magasinId, step, methode, invStock, invTsaky, ventesLogStock, ventesLogTsaky, achatsLogStock, achatsLogTsaky, argentReel]);

  const loadJournee = useCallback(async () => {
    if (!magasinId) return;
    try {
      const enCours = await api.journees.getEnCours(magasinId);
      setJournee(enCours);
      if (enCours) {
        setDepenses(enCours.depenses || []);
        setMethode(enCours.methode_inventaire);
        // Don't override step if already restored from localStorage
      }
    } catch { setJournee(null); }
  }, [magasinId]);

  useEffect(() => { loadJournee(); }, [loadJournee]);

  // Chargement initial des produits pour les sélecteurs
  useEffect(() => {
    if (!magasinId) return;
    api.stock.getAll(magasinId).then(setStockList).catch(() => {});
    api.tsaky.getAll(magasinId).then(setTsakyList).catch(() => {});
  }, [magasinId]);

  // ── Handlers ─────────────────────────────────────

  async function handleCreerJournee(e) {
    e.preventDefault();
    setError("");
    try {
      const j = await api.journees.creer(magasinId, date, methode);
      setJournee(j);
      setMsg("Journée ouverte");
      setTimeout(() => setMsg(""), 1500);
      const [s, t] = await Promise.all([
        api.stock.getAll(magasinId),
        api.tsaky.getAll(magasinId),
      ]);
      setStockList(s);
      setTsakyList(t);
      setStep(1);
    } catch (err) { setError(err.message); }
  }

  // --- Achats (compact : select + qte + ajouter → log) ---

  async function handleAchatStock() {
    const id = Number(achatStockProduitId);
    const qte = Number(achatStockQte);
    if (!id || !qte || qte <= 0) { setError("Choisissez un produit et une quantité"); return; }
    try {
      const produitAvant = stockList.find((p) => p.id === id);
      const stockAvant = produitAvant?.quantite_stock ?? 0;
      const resultat = await api.stock.entree(id, qte);
      // Mettre à jour le stock localement (sans recharger tout)
      setStockList((prev) =>
        prev.map((p) => (p.id === id ? { ...p, quantite_stock: p.quantite_stock + qte } : p))
      );
      setAchatsLogStock((prev) => [
        { id: Date.now(), produit_id: id, nom: resultat.nom, qte, stockAvant, stockApres: stockAvant + qte },
        ...prev,
      ]);
      setAchatStockProduitId("");
      setAchatStockQte("");
    } catch (err) { setError(err.message); }
  }

  async function handleAchatTsaky() {
    const id = Number(achatTsakyProduitId);
    const qte = Number(achatTsakyQte);
    if (!id || !qte || qte <= 0) { setError("Choisissez un produit et une quantité"); return; }
    try {
      const produitAvant = tsakyList.find((p) => p.id === id);
      const stockAvant = produitAvant?.quantite_jour ?? 0;
      const resultat = await api.tsaky.entree(id, qte);
      setTsakyList((prev) =>
        prev.map((p) => (p.id === id ? { ...p, quantite_jour: p.quantite_jour + qte } : p))
      );
      setAchatsLogTsaky((prev) => [
        { id: Date.now(), produit_id: id, nom: resultat.nom, qte, stockAvant, stockApres: stockAvant + qte },
        ...prev,
      ]);
      setAchatTsakyProduitId("");
      setAchatTsakyQte("");
    } catch (err) { setError(err.message); }
  }

  async function handleNewStock(e) {
    e.preventDefault();
    try {
      const p = await api.stock.create(magasinId, newStockNom, Number(newStockPrix));
      setNewStockNom(""); setNewStockPrix(""); setShowNewStock(false);
      setStockList((prev) => [...prev, p]);
    } catch (err) { setError(err.message); }
  }

  async function handleNewTsaky(e) {
    e.preventDefault();
    try {
      const p = await api.tsaky.create(magasinId, newTsakyNom, Number(newTsakyPrix));
      setNewTsakyNom(""); setNewTsakyPrix(""); setShowNewTsaky(false);
      setTsakyList((prev) => [...prev, p]);
    } catch (err) { setError(err.message); }
  }

  // --- Inventaire ---
  async function handleInventaireStock() {
    setError("");
    let lignes;
    if (methode === "saisie_directe") {
      lignes = ventesLogStock.map((e) => {
        if (e.fractionne) return { produit_id: e.produit_id, montant_encaisse: Number(e.qte) };
        return { produit_id: e.produit_id, quantite_vendue: Number(e.qte) };
      });
    } else {
      lignes = stockList
        .filter((p) => invStock[p.id] !== undefined && invStock[p.id] !== "")
        .map((p) => {
          if (p.vente_fractionnee) {
            return { produit_id: p.id, montant_encaisse: Number(invStock[p.id]) };
          }
          return { produit_id: p.id, quantite_restante: Number(invStock[p.id]) };
        });
    }
    if (lignes.length === 0) { setInvStockSaved(true); return; }
    await api.journees.inventaireStock(journee.id, lignes);
    setInvStockSaved(true);
  }

  async function handleInventaireTsaky() {
    setError("");
    let lignes;
    if (methode === "saisie_directe") {
      lignes = ventesLogTsaky.map((e) => {
        if (e.vrac) return { produit_id: e.produit_id, montant_libre: Number(e.qte) };
        return { produit_id: e.produit_id, quantite_vendue: Number(e.qte) };
      });
    } else {
      lignes = tsakyList
        .filter((p) => {
          if (p.type === "vrac") return invTsaky[p.id] !== undefined && invTsaky[p.id] !== "";
          return invTsaky[p.id] !== undefined && invTsaky[p.id] !== "";
        })
        .map((p) => {
          if (p.type === "vrac") {
            return { produit_id: p.id, montant_libre: Number(invTsaky[p.id]) };
          }
          return { produit_id: p.id, quantite_restante: Number(invTsaky[p.id]) };
        });
    }
    if (lignes.length === 0) { setInvTsakySaved(true); return; }
    await api.journees.inventaireTsaky(journee.id, lignes);
    setInvTsakySaved(true);
  }

  // --- Ventes directes (saisie_directe) ---

  function handleAjouterVenteStock() {
    setError("");
    const id = Number(venteStockProduitId);
    const produit = stockList.find((p) => p.id === id);
    if (!produit) { setError("Sélectionnez un produit"); return; }
    if (produit.vente_fractionnee) {
      const montant = Number(venteStockQte);
      if (!montant || montant <= 0) { setError("Entrez un montant valide"); return; }
      setVentesLogStock((prev) => {
        // Check if product already exists
        const existingIndex = prev.findIndex(e => e.produit_id === id);
        if (existingIndex !== -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            qte: updated[existingIndex].qte + montant,
            montant: updated[existingIndex].montant + montant
          };
          return updated;
        }
        return [...prev, { id: Date.now(), produit_id: id, nom: produit.nom, qte: montant, montant, fractionne: true }];
      });
    } else {
      const qte = Number(venteStockQte);
      if (!qte || qte <= 0) { setError("Entrez une quantité valide"); return; }
      setVentesLogStock((prev) => {
        // Check if product already exists
        const existingIndex = prev.findIndex(e => e.produit_id === id);
        if (existingIndex !== -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            qte: updated[existingIndex].qte + qte,
            montant: updated[existingIndex].montant + qte * produit.prix_unitaire
          };
          return updated;
        }
        return [...prev, { id: Date.now(), produit_id: id, nom: produit.nom, qte, montant: qte * produit.prix_unitaire, fractionne: false }];
      });
    }
    setVenteStockProduitId("");
    setVenteStockQte("");
  }

  function handleAjouterVenteTsaky() {
    setError("");
    const id = Number(venteTsakyProduitId);
    const produit = tsakyList.find((p) => p.id === id);
    if (!produit) { setError("Sélectionnez un produit"); return; }
    if (produit.type === "vrac") {
      const montant = Number(venteTsakyQte);
      if (!montant || montant <= 0) { setError("Entrez un montant valide"); return; }
      setVentesLogTsaky((prev) => {
        // Check if product already exists
        const existingIndex = prev.findIndex(e => e.produit_id === id);
        if (existingIndex !== -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            qte: updated[existingIndex].qte + montant,
            montant: updated[existingIndex].montant + montant
          };
          return updated;
        }
        return [...prev, { id: Date.now(), produit_id: id, nom: produit.nom, qte: montant, montant, vrac: true }];
      });
    } else {
      const qte = Number(venteTsakyQte);
      if (!qte || qte <= 0) { setError("Entrez une quantité valide"); return; }
      setVentesLogTsaky((prev) => {
        // Check if product already exists
        const existingIndex = prev.findIndex(e => e.produit_id === id);
        if (existingIndex !== -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            qte: updated[existingIndex].qte + qte,
            montant: updated[existingIndex].montant + qte * produit.prix_unitaire
          };
          return updated;
        }
        return [...prev, { id: Date.now(), produit_id: id, nom: produit.nom, qte, montant: qte * produit.prix_unitaire, vrac: false }];
      });
    }
    setVenteTsakyProduitId("");
    setVenteTsakyQte("");
  }

  // --- Dépenses ---
  async function handleAjouterDepense(e) {
    e.preventDefault();
    setError("");
    const body = { type: depType, libelle: depLibelle || undefined, hors_jour: depHorsJour };
    if (depType === "argent") {
      if (!depMontant || Number(depMontant) <= 0) { setError("Le montant doit être > 0"); return; }
      body.montant = Number(depMontant);
    } else {
      if (!depProduitId || !depQte || Number(depQte) <= 0) { setError("Sélectionnez un produit et une quantité"); return; }
      body.produit_cible = depCible;
      body.produit_id = Number(depProduitId);
      body.quantite = Number(depQte);
    }
    try {
      const d = await api.journees.ajouterDepense(journee.id, body);
      setDepenses([...depenses, d]);
      setDepMontant(""); setDepQte(""); setDepProduitId(""); setDepLibelle(""); setDepHorsJour(false);
      const [s, t] = await Promise.all([api.stock.getAll(magasinId), api.tsaky.getAll(magasinId)]);
      setStockList(s); setTsakyList(t);
    } catch (err) { setError(err.message); }
  }

  async function handleSupprimerDepense(depId) {
    setDepEnSuppression(null);
    try {
      await api.journees.supprimerDepense(journee.id, depId);
      setDepenses(depenses.filter((d) => d.id !== depId));
      const [s, t] = await Promise.all([api.stock.getAll(magasinId), api.tsaky.getAll(magasinId)]);
      setStockList(s); setTsakyList(t);
    } catch (err) { setError(err.message); }
  }

  const depMontantAuto = (() => {
    if (depType !== "produit" || !depProduitId || !depQte || Number(depQte) <= 0) return null;
    const liste = depCible === "stock" ? stockList : tsakyList;
    const p = liste.find((p) => p.id === Number(depProduitId));
    if (!p) return null;
    return Number(depQte) * p.prix_unitaire;
  })();

  // ── GoTo Dépenses (sauvegarde auto de l'inventaire) ──

  async function handleGoToDepenses() {
    setError("");
    try {
      await handleInventaireStock();
      await handleInventaireTsaky();
      setStep(3);
    } catch (err) {
      setError(err.message);
    }
  }

  // --- Calcul + Clôture ---
  async function goToCloture() {
    setError("");
    try {
      const r = await api.journees.calculer(journee.id);
      setRecette(r);
      setStep(4);
    } catch (err) { setError(err.message); }
  }

  async function handleCloturer() {
    setShowConfirm(false);
    setError("");
    try {
      const c = await api.journees.cloturer(journee.id, Number(argentReel));
      setCloturee(c);
      setRecette(c);
      // Clear localStorage state since journée is closed
      if (magasinId) {
        localStorage.removeItem(`barako_journee_step_${magasinId}`);
        localStorage.removeItem(`barako_journee_methode_${magasinId}`);
        localStorage.removeItem(`barako_journee_invStock_${magasinId}`);
        localStorage.removeItem(`barako_journee_invTsaky_${magasinId}`);
        localStorage.removeItem(`barako_journee_ventesLogStock_${magasinId}`);
        localStorage.removeItem(`barako_journee_ventesLogTsaky_${magasinId}`);
        localStorage.removeItem(`barako_journee_achatsLogStock_${magasinId}`);
        localStorage.removeItem(`barako_journee_achatsLogTsaky_${magasinId}`);
        localStorage.removeItem(`barako_journee_argentReel_${magasinId}`);
      }
      // Reset local state
      setStep(0);
      setMethode("comptage_manuel");
      setInvStock({});
      setInvTsaky({});
      setVentesLogStock([]);
      setVentesLogTsaky([]);
      setAchatsLogStock([]);
      setAchatsLogTsaky([]);
      setArgentReel("");
    } catch (err) { setError(err.message); }
  }

  // Aperçus en direct
  const ecartPreview = (() => {
    if (!recette || !argentReel || argentReel === "" || Number(argentReel) < 0) return null;
    return Number(argentReel) - recette.recette_theorique_nette;
  })();

  const totalVentesStock = (() => {
    if (methode === "saisie_directe") {
      return ventesLogStock.reduce((s, e) => s + e.montant, 0);
    }
    let total = 0;
    for (const p of stockList) {
      const val = invStock[p.id];
      if (val === undefined || val === "") continue;
      if (p.vente_fractionnee) {
        total += Number(val);
      } else {
        const qv = p.quantite_stock - Number(val);
        if (qv > 0) total += qv * p.prix_unitaire;
      }
    }
    return total;
  })();

  // ── Raccourcis clavier ────────────────────────

  useKeyBindings({
    "Escape": () => {
      if (showConfirm) setShowConfirm(false);
      else if (depEnSuppression) setDepEnSuppression(null);
      else if (compMode) { setCompMode(false); setCompIdx(0); }
      else if (error) setError("");
      else if (step > 0) setStep(step - 1);
    },
    "ctrl+enter": () => {
      if (step === 1) {
        if (achatStockProduitId) handleAchatStock();
        else if (achatTsakyProduitId) handleAchatTsaky();
      } else if (step === 2) {
        handleGoToDepenses();
      } else if (step === 3) {
        goToCloture();
      }
    },
    "ctrl+s": () => {
      if (step === 2) handleGoToDepenses();
    },
  });

  const totalVentesTsaky = (() => {
    if (methode === "saisie_directe") {
      return ventesLogTsaky.reduce((s, e) => s + e.montant, 0);
    }
    let total = 0;
    for (const p of tsakyList) {
      const val = invTsaky[p.id];
      if (val === undefined || val === "") continue;
      if (p.type === "vrac") {
        total += Number(val);
      } else {
        const qv = p.quantite_jour - Number(val);
        if (qv > 0) total += qv * p.prix_unitaire;
      }
    }
    return total;
  })();

  // ── Rendu ─────────────────────────────────────────

  if (!magasinId) return (
    <div className="page">
      <div className="eyebrow">Journée</div>
      <h1 className="page-title">Sélectionnez un magasin</h1>
      <p className="page-sub">Allez dans le Tableau de bord pour choisir un magasin avant d'ouvrir une journée.</p>
    </div>
  );

  // Nom du jour en français
  const jours = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const dateObj = new Date(date + "T12:00:00");
  const dateFormatted = `${jours[dateObj.getDay()] || ""} ${dateObj.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}`;

  return (
    <div className="page">
      {error && (
        <div className="alert alert-error" style={{ marginBottom: "24px" }}>
          {error}
          <button className="btn btn-sm btn-outline" onClick={() => setError("")}>✕</button>
        </div>
      )}
      {msg && <div className="alert alert-success" style={{ marginBottom: "24px" }}>{msg}</div>}

      {showConfirm && (
        <ConfirmDialog
          title="Clôturer la journée ?"
          message="La journée sera clôturée et les quantités de tsaky repartiront à zéro pour demain. Continuer ?"
          onConfirm={handleCloturer}
          onCancel={() => setShowConfirm(false)}
        />
      )}
      {depEnSuppression !== null && (
        <ConfirmDialog
          title="Supprimer cette dépense ?"
          message="Cette dépense sera retirée et les quantités seront remboursées dans le stock si c'était une dépense produit."
          onConfirm={() => handleSupprimerDepense(depEnSuppression)}
          onCancel={() => setDepEnSuppression(null)}
        />
      )}

      {/* ── Barre de progression ──────────────────── */}
      {journee && !cloturee && <ProgressBar step={step} />}

      {/* ====================================================
          ÉTAPE 0 — DÉBUT DE JOURNÉE
          ==================================================== */}
      {!journee && !cloturee && (
        <>
          <div className="eyebrow">Étape 1 sur 5</div>
          <h1 className="page-title">Quelle journée commence&nbsp;?</h1>
          <p className="page-sub">
            Confirmez la date, puis choisissez comment vous voulez compter les ventes ce soir.
            Ce choix s'applique à toute la clôture d'aujourd'hui.
          </p>

          <div className="field-block">
            <label htmlFor="date-jour">Date de la journée</label>
            <input id="date-jour" type="text" className="date-input" value={dateFormatted} readOnly />
            <input
              type="date" value={date} onChange={(e) => setDate(e.target.value)}
              style={{ marginTop: "8px", padding: "10px 12px", border: "1.5px solid #e4e0d6", borderRadius: "8px", fontFamily: "Inter, sans-serif", fontSize: "14px", background: "#fff", display: "block" }}
            />
            <div className="date-hint">Pré-remplie avec aujourd'hui — à modifier seulement si besoin.</div>
          </div>

          <div>
            <div className="method-label">Méthode d'inventaire pour aujourd'hui</div>
            <div className="method-grid">
              {METHODES.map((m) => (
                <div
                  key={m.value}
                  className={`method-card ${methode === m.value ? "selected" : ""}`}
                  onClick={() => setMethode(m.value)}
                >
                  <div className="check" />
                  <div className="m-title">{m.titre}</div>
                  <div className="m-desc">{m.desc}</div>
                  <div className="m-example">{m.exemple}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="actions" style={{ marginTop: "40px" }}>
            <button className="btn btn-primary" onClick={handleCreerJournee}>
              Commencer les achats →
            </button>
          </div>
        </>
      )}

      {/* ====================================================
          ÉTAPE 1 — ACHATS (compact : select + qte → log)
          ==================================================== */}
      {journee && step === 1 && (
        <>
          {/* ── Achats Stock ── */}
          <div className="card" style={{ border: "1.5px solid #2d5b4e" }}>
            <h2 style={{ color: "#2d5b4e" }}>Achats — Stock</h2>

            {/* Formulaire compact */}
            <div className="form-row" style={{ gap: "8px", marginBottom: "16px" }}>
              <Autocomplete
                items={stockList}
                value={achatStockProduitId}
                onChange={(id) => setAchatStockProduitId(id ?? "")}
                placeholder="Rechercher un produit stock..."
                usedIds={achatsLogStock.map((e) => e.produit_id)}
                formatItem={(p) => `${formatAr(p.prix_unitaire)} — stock: ${p.quantite_stock}`}
                accentColor="#2d5b4e"
              />
              <input
                type="number" min="0" step="any" placeholder="Qté"
                className="input-sm" style={{ width: "80px" }}
                value={achatStockQte}
                onChange={(e) => setAchatStockQte(e.target.value)}
              />
              <button className="btn btn-sm btn-stock" onClick={handleAchatStock}>
                Ajouter
              </button>
            </div>

            {/* Lien ajout nouveau produit */}
            {!showNewStock ? (
              <button className="btn btn-sm btn-outline" onClick={() => setShowNewStock(true)} style={{ marginBottom: "12px" }}>
                + Nouveau produit
              </button>
            ) : (
              <form onSubmit={handleNewStock} className="inline-form" style={{ marginBottom: "12px" }}>
                <input placeholder="Nom" value={newStockNom} onChange={(e) => setNewStockNom(e.target.value)} required />
                <input type="number" min="1" placeholder="Prix (Ar)" className="input-sm"
                  value={newStockPrix} onChange={(e) => setNewStockPrix(e.target.value)} required />
                <button type="submit" className="btn btn-sm btn-stock">Créer</button>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setShowNewStock(false)}>Annuler</button>
              </form>
            )}

            {/* Historique des entrées */}
            {achatsLogStock.length > 0 && (
              <div className="list" style={{ marginTop: "8px" }}>
                {achatsLogStock.map((e) => (
                  <div key={e.id} className="list-item" style={{ fontSize: "13px" }}>
                    <span style={{ fontWeight: 500 }}>{e.nom}</span>
                    <span style={{ color: "#2d5b4e" }}>
                      +{e.qte} — {e.stockAvant} → {e.stockApres}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {achatsLogStock.length === 0 && (
              <p className="text-muted" style={{ fontSize: "13px" }}>Aucune entrée stock pour l'instant.</p>
            )}
          </div>

          {/* ── Achats Tsaky ── */}
          <div className="card" style={{ border: "1.5px solid #b5562c" }}>
            <h2 style={{ color: "#b5562c" }}>Achats — Tsaky</h2>

            <div className="form-row" style={{ gap: "8px", marginBottom: "16px" }}>
              <Autocomplete
                items={tsakyList}
                value={achatTsakyProduitId}
                onChange={(id) => setAchatTsakyProduitId(id ?? "")}
                placeholder="Rechercher un tsaky..."
                usedIds={achatsLogTsaky.map((e) => e.produit_id)}
                formatItem={(p) => `${formatAr(p.prix_unitaire)} — dispo: ${p.quantite_jour}`}
                accentColor="#b5562c"
              />
              <input
                type="number" min="0" step="any" placeholder="Qté"
                className="input-sm" style={{ width: "80px" }}
                value={achatTsakyQte}
                onChange={(e) => setAchatTsakyQte(e.target.value)}
              />
              <button className="btn btn-sm btn-tsaky" onClick={handleAchatTsaky}>
                Ajouter
              </button>
            </div>

            {!showNewTsaky ? (
              <button className="btn btn-sm btn-outline" onClick={() => setShowNewTsaky(true)} style={{ marginBottom: "12px" }}>
                + Nouveau produit
              </button>
            ) : (
              <form onSubmit={handleNewTsaky} className="inline-form" style={{ marginBottom: "12px" }}>
                <input placeholder="Nom" value={newTsakyNom} onChange={(e) => setNewTsakyNom(e.target.value)} required />
                <input type="number" min="1" placeholder="Prix (Ar)" className="input-sm"
                  value={newTsakyPrix} onChange={(e) => setNewTsakyPrix(e.target.value)} required />
                <button type="submit" className="btn btn-sm btn-tsaky">Créer</button>
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setShowNewTsaky(false)}>Annuler</button>
              </form>
            )}

            {achatsLogTsaky.length > 0 && (
              <div className="list" style={{ marginTop: "8px" }}>
                {achatsLogTsaky.map((e) => (
                  <div key={e.id} className="list-item" style={{ fontSize: "13px" }}>
                    <span style={{ fontWeight: 500 }}>{e.nom}</span>
                    <span style={{ color: "#b5562c" }}>
                      +{e.qte} — {e.stockAvant} → {e.stockApres}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {achatsLogTsaky.length === 0 && (
              <p className="text-muted" style={{ fontSize: "13px" }}>Aucune entrée tsaky pour l'instant.</p>
            )}

            <div className="step-nav">
              <span />
              <button className="btn btn-primary" onClick={() => setStep(2)}>Inventaire →</button>
            </div>
          </div>
        </>
      )}

      {/* ====================================================
          ÉTAPE 2 — INVENTAIRE
          ==================================================== */}
      {journee && step === 2 && (
        <>
          <div className="card" style={{ border: "1.5px solid #2d5b4e" }}>
            <h2 style={{ color: "#2d5b4e" }}>
              Inventaire — Stock
              <span className="badge badge-method" style={{ marginLeft: "8px" }}>
                {methode === "comptage_manuel" ? "Restants" : "Vendus"}
              </span>
            </h2>

            {methode === "comptage_manuel" ? (
              <>
                {!compMode && stockList.filter((p) => p.quantite_stock > 0).length > 0 && (
                  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
                    <button className="btn btn-sm btn-stock" onClick={() => { setCompMode(true); setCompIdx(0); }}>
                      <svg className="btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M4 4h12v12H4z" /><path d="M8 10l2 2 4-4" />
                      </svg>
                      Rapide
                    </button>
                  </div>
                )}
                {compMode && (() => {
                  const prods = stockList.filter((p) => p.quantite_stock > 0);
                  return (
                    <div className="quick-bar section-stock" style={{ marginBottom: "10px" }}>
                      <div className="quick-bar-info">
                        <span>Produit <strong>{compIdx + 1}/{prods.length}</strong> : <strong>{prods[compIdx]?.nom}</strong></span>
                      </div>
                      <span className="quick-bar-hint">Entrée = valider & suivre · Entrée vide = passer · Échap = quitter</span>
                    </div>
                  );
                })()}
                {stockList.filter((p) => p.quantite_stock > 0).length === 0 ? (
                  <p className="text-muted">Aucun produit stock disponible.</p>
                ) : (
                  <div className="table-wrap" style={{ marginBottom: "12px" }}>
                    <table className={`table ${compMode ? "table-quick" : ""}`}>
                      <>
                        <thead>
                          <tr>
                            <th>Produit</th>
                            <th>Prix</th>
                            <th>Avant</th>
                            <th>Restant</th>
                            <th>Vente calculée</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const produitsComp = stockList.filter((x) => x.quantite_stock > 0);
                            return produitsComp.map((p) => {
                              const estActif = compMode && produitsComp[compIdx]?.id === p.id;
                              return p.vente_fractionnee ? (
                                <LigneInventaireFractionne key={p.id} produit={p}
                                  montant={invStock[p.id]}
                                  onChange={(val) => setInvStock({ ...invStock, [p.id]: val })}
                                  inputRef={estActif ? (el) => { compRefs.current[String(p.id)] = el; } : undefined}
                                  disabled={compMode && !estActif}
                                  onKeyDown={estActif ? (e) => {
                                    if (e.key === "Enter") { e.preventDefault(); avancerComptage("stock"); }
                                  } : undefined} />
                              ) : (
                                <LigneInventaireComptage key={p.id} produit={p}
                                  quantiteAvant={p.quantite_stock}
                                  value={invStock[p.id]}
                                  onChange={(val) => setInvStock({ ...invStock, [p.id]: val })}
                                  inputRef={estActif ? (el) => { compRefs.current[String(p.id)] = el; } : undefined}
                                  disabled={compMode && !estActif}
                                  onKeyDown={estActif ? (e) => {
                                    if (e.key === "Enter") { e.preventDefault(); avancerComptage("stock"); }
                                  } : undefined} />
                              );
                            });
                          })()}
                        </tbody>
                      </>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="form-row" style={{ gap: "8px", marginBottom: "16px" }}>
                  <Autocomplete
                    items={stockList.filter((p) => p.quantite_stock > 0)}
                    value={venteStockProduitId}
                    onChange={(id) => setVenteStockProduitId(id ?? "")}
                    placeholder="Rechercher un produit stock..."
                    formatItem={(p) => p.vente_fractionnee ? "Fractionné — montant libre" : `${formatAr(p.prix_unitaire)} — stock: ${p.quantite_stock}`}
                    accentColor="#2d5b4e"
                  />
                  <input
                    type="number" min="0" step="any" placeholder={venteStockProduitId && stockList.find((p) => p.id === Number(venteStockProduitId))?.vente_fractionnee ? "Montant (Ar)" : "Qté"}
                    className="input-sm" style={{ width: "100px" }}
                    value={venteStockQte}
                    onChange={(e) => setVenteStockQte(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAjouterVenteStock())}
                  />
                  <button className="btn btn-sm btn-stock" onClick={handleAjouterVenteStock}>Ajouter</button>
                </div>

                {ventesLogStock.length > 0 && (
                  <div className="table-wrap" style={{ marginBottom: "12px" }}>
                    <table className="table" style={{ fontSize: "13px" }}>
                      <thead>
                        <tr>
                          <th>Produit</th>
                          <th>Vendu</th>
                          <th style={{ textAlign: "right" }}>Montant</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {ventesLogStock.map((e) => (
                          <tr key={e.id}>
                            <td style={{ fontWeight: 500 }}>{e.nom}</td>
                            <td className="mono">{e.fractionne ? `${e.qte.toLocaleString()} Ar` : e.qte}</td>
                            <td className="mono" style={{ textAlign: "right", color: "#2d5b4e", fontWeight: 600 }}>{formatAr(e.montant)}</td>
                            <td>
                              <button className="btn btn-sm btn-outline" style={{ padding: "2px 6px", fontSize: "12px" }}
                                onClick={() => setVentesLogStock((prev) => prev.filter((x) => x.id !== e.id))}>✕</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {ventesLogStock.length === 0 && (
                  <p className="text-muted" style={{ fontSize: "13px" }}>Ajoutez les produits vendus un par un.</p>
                )}
              </>
            )}

            <SousTotal couleur="#2d5b4e" label="Total ventes Stock" montant={totalVentesStock} />
          </div>

          <div className="card" style={{ border: "1.5px solid #b5562c" }}>
            <h2 style={{ color: "#b5562c" }}>Inventaire — Tsaky</h2>

            {methode === "comptage_manuel" ? (
              <>
                {!compMode && tsakyList.filter((p) => p.type === "vrac" || p.quantite_jour > 0).length > 0 && (
                  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "8px" }}>
                    <button className="btn btn-sm btn-tsaky" onClick={() => { setCompMode(true); setCompIdx(0); }}>
                      <svg className="btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M4 4h12v12H4z" /><path d="M8 10l2 2 4-4" />
                      </svg>
                      Rapide
                    </button>
                  </div>
                )}
                {compMode && (() => {
                  const prods = tsakyList.filter((p) => p.type === "vrac" || p.quantite_jour > 0);
                  return (
                    <div className="quick-bar section-tsaky" style={{ marginBottom: "10px" }}>
                      <div className="quick-bar-info">
                        <span>Produit <strong>{compIdx + 1}/{prods.length}</strong> : <strong>{prods[compIdx]?.nom}</strong></span>
                      </div>
                      <span className="quick-bar-hint">Entrée = valider & suivre · Entrée vide = passer · Échap = quitter</span>
                    </div>
                  );
                })()}
                {tsakyList.filter((p) => p.type === "vrac" || p.quantite_jour > 0).length === 0 ? (
                  <p className="text-muted">Aucun produit tsaky disponible.</p>
                ) : (
                  <div className="table-wrap" style={{ marginBottom: "12px" }}>
                    <table className={`table ${compMode ? "table-quick" : ""}`}>
                      <>
                        <thead>
                          <tr>
                            <th>Produit</th>
                            <th>Prix</th>
                            <th>Avant</th>
                            <th>Restant</th>
                            <th>Vente calculée</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const produitsComp = tsakyList.filter((x) => x.type === "vrac" || x.quantite_jour > 0);
                            return produitsComp.map((p) => {
                              const estActif = compMode && produitsComp[compIdx]?.id === p.id;
                              return p.type === "vrac" ? (
                                <LigneInventaireVrac key={p.id} produit={p}
                                  montant={invTsaky[p.id]}
                                  onChange={(val) => setInvTsaky({ ...invTsaky, [p.id]: val })}
                                  inputRef={estActif ? (el) => { compRefs.current[String(p.id)] = el; } : undefined}
                                  disabled={compMode && !estActif}
                                  onKeyDown={estActif ? (e) => {
                                    if (e.key === "Enter") { e.preventDefault(); avancerComptage("tsaky"); }
                                  } : undefined} />
                              ) : (
                                <LigneInventaireComptage key={p.id} produit={p}
                                  quantiteAvant={p.quantite_jour}
                                  value={invTsaky[p.id]}
                                  onChange={(val) => setInvTsaky({ ...invTsaky, [p.id]: val })}
                                  inputRef={estActif ? (el) => { compRefs.current[String(p.id)] = el; } : undefined}
                                  disabled={compMode && !estActif}
                                  onKeyDown={estActif ? (e) => {
                                    if (e.key === "Enter") { e.preventDefault(); avancerComptage("tsaky"); }
                                  } : undefined} />
                              );
                            });
                          })()}
                        </tbody>
                      </>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="form-row" style={{ gap: "8px", marginBottom: "16px" }}>
                  <Autocomplete
                    items={tsakyList.filter((p) => p.type === "vrac" || p.quantite_jour > 0)}
                    value={venteTsakyProduitId}
                    onChange={(id) => setVenteTsakyProduitId(id ?? "")}
                    placeholder="Rechercher un tsaky..."
                    formatItem={(p) => p.type === "vrac" ? "Vrac — montant libre" : `${formatAr(p.prix_unitaire)} — dispo: ${p.quantite_jour}`}
                    accentColor="#b5562c"
                  />
                  <input
                    type="number" min="0" step="any" placeholder={venteTsakyProduitId && tsakyList.find((p) => p.id === Number(venteTsakyProduitId))?.type === "vrac" ? "Montant (Ar)" : "Qté"}
                    className="input-sm" style={{ width: "100px" }}
                    value={venteTsakyQte}
                    onChange={(e) => setVenteTsakyQte(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAjouterVenteTsaky())}
                  />
                  <button className="btn btn-sm btn-tsaky" onClick={handleAjouterVenteTsaky}>Ajouter</button>
                </div>

                {ventesLogTsaky.length > 0 && (
                  <div className="table-wrap" style={{ marginBottom: "12px" }}>
                    <table className="table" style={{ fontSize: "13px" }}>
                      <thead>
                        <tr>
                          <th>Produit</th>
                          <th>Vendu</th>
                          <th style={{ textAlign: "right" }}>Montant</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {ventesLogTsaky.map((e) => (
                          <tr key={e.id}>
                            <td style={{ fontWeight: 500 }}>{e.nom}</td>
                            <td className="mono">{e.vrac ? `${e.qte.toLocaleString()} Ar` : e.qte}</td>
                            <td className="mono" style={{ textAlign: "right", color: "#b5562c", fontWeight: 600 }}>{formatAr(e.montant)}</td>
                            <td>
                              <button className="btn btn-sm btn-outline" style={{ padding: "2px 6px", fontSize: "12px" }}
                                onClick={() => setVentesLogTsaky((prev) => prev.filter((x) => x.id !== e.id))}>✕</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {ventesLogTsaky.length === 0 && (
                  <p className="text-muted" style={{ fontSize: "13px" }}>Ajoutez les tsaky vendus un par un.</p>
                )}
              </>
            )}

            <SousTotal couleur="#b5562c" label="Total ventes Tsaky" montant={totalVentesTsaky} />

            <div className="step-nav">
              <button className="btn btn-outline" onClick={() => setStep(1)}>← Achats</button>
              <button className="btn btn-primary" onClick={handleGoToDepenses}>
                Enregistrer & continuer → Dépenses
              </button>
            </div>
          </div>
        </>
      )}

      {/* ====================================================
          ÉTAPE 3 — DÉPENSES
          ==================================================== */}
      {journee && step === 3 && (
        <div className="card">
          <h2>Dépenses</h2>

          <form onSubmit={handleAjouterDepense}>
            <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
              <button type="button" className={`btn ${depType === "argent" ? "btn-primary" : "btn-outline"}`}
                onClick={() => setDepType("argent")}>Argent</button>
              <button type="button" className={`btn ${depType === "produit" ? "btn-primary" : "btn-outline"}`}
                onClick={() => setDepType("produit")}>Produit</button>
              <button type="button" className={`btn ${depType === "perte" ? "btn-perte" : "btn-outline"}`}
                onClick={() => setDepType("perte")}>Perte / Casse</button>
            </div>

            <div className="form-row" style={{ gap: "8px" }}>
              {depType === "argent" ? (
                <input type="number" min="1" placeholder="Montant (Ar)" className="input-sm"
                  style={{ flex: "1", minWidth: "120px" }}
                  value={depMontant} onChange={(e) => setDepMontant(e.target.value)} required />
              ) : (
                <>
                  <select value={depCible} onChange={(e) => setDepCible(e.target.value)}>
                    <option value="stock">Stock</option>
                    <option value="tsaky">Tsaky</option>
                  </select>
                  <Autocomplete
                    items={depCible === "stock" ? stockList : tsakyList}
                    value={depProduitId}
                    onChange={(id) => setDepProduitId(id ?? "")}
                    placeholder="— Produit —"
                    usedIds={depenses.filter((d) => d.produit_id).map((d) => d.produit_id)}
                    formatItem={(p) => formatAr(p.prix_unitaire)}
                  />
                  <input type="number" min="0" step="any" placeholder="Qté" className="input-sm"
                    value={depQte} onChange={(e) => setDepQte(e.target.value)} required />
                </>
              )}
              <input placeholder={depType === "perte" ? "Raison *" : "Libellé"}
                value={depLibelle} onChange={(e) => setDepLibelle(e.target.value)}
                style={{ flex: "1", minWidth: "140px" }} required={depType === "perte"} />
              <button type="submit" className="btn btn-sm btn-primary">Ajouter</button>
            </div>

            {depType === "perte" && (
              <p style={{ fontSize: "12px", color: "#8b5e3c", marginTop: "6px", fontStyle: "italic" }}>
                La perte sera déduite du stock sans impacter la recette théorique.
              </p>
            )}

            {depMontantAuto !== null && (
              <p style={{ fontSize: "13px", color: "#5c5a54", marginTop: "8px" }}>
                Montant estimé : <strong>{formatAr(depMontantAuto)}</strong>
              </p>
            )}

            <label style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "12px", fontSize: "13px", color: "#666", cursor: "pointer" }}>
              <input type="checkbox" checked={depHorsJour} onChange={(e) => setDepHorsJour(e.target.checked)} />
              Dépense hors-jour
              <span style={{ fontSize: "12px", color: "#aaa", fontStyle: "italic" }}>(achat pour demain, frais annexe)</span>
            </label>
          </form>

          {depenses.length > 0 && (
            <div className="table-wrap" style={{ marginTop: "20px" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Libellé</th>
                    <th style={{ textAlign: "right" }}>Montant</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {depenses.map((d) => (
                    <tr key={d.id} className={d.type === "perte" ? "inv-perte-row" : ""}>
                      <td>
                        {d.type === "perte" ? (
                          <span className="badge badge-perte">Perte</span>
                        ) : (
                          <span className={`badge ${d.type === "argent" ? "badge-argent" : "badge-produit"}`}>
                            {d.type === "argent" ? "Argent" : "Produit"}
                          </span>
                        )}
                        {!!d.hors_jour && (
                          <span className="badge badge-empty" style={{ marginLeft: "4px", fontSize: "10px" }}>Hors-jour</span>
                        )}
                      </td>
                      <td>{d.libelle || "—"}</td>
                      <td className="mono" style={{ color: d.type === "perte" ? "#8b5e3c" : "#a33b2b" }}>
                        {d.type === "perte" ? formatAr(d.montant) : `-${formatAr(d.montant)}`}
                      </td>
                      <td>
                        <button className="btn btn-sm btn-danger" onClick={() => setDepEnSuppression(d.id)}>Suppr.</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {depenses.filter((d) => d.type !== "perte").length > 0 && (
            <div style={{ textAlign: "right", marginTop: "8px", fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700, fontSize: "16px", color: "#a33b2b" }}>
              Total dépenses : -{formatAr(depenses.filter((d) => d.type !== "perte").reduce((s, d) => s + d.montant, 0))}
            </div>
          )}
          {depenses.filter((d) => d.type === "perte").length > 0 && (
            <div style={{ textAlign: "right", marginTop: "4px", fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600, fontSize: "14px", color: "#8b5e3c" }}>
              Pertes (hors recette) : {formatAr(depenses.filter((d) => d.type === "perte").reduce((s, d) => s + d.montant, 0))}
            </div>
          )}

          <div className="step-nav">
            <button className="btn btn-outline" onClick={() => setStep(2)}>← Inventaire</button>
            <button className="btn btn-primary" onClick={goToCloture}>Voir le résumé →</button>
          </div>
        </div>
      )}

      {/* ====================================================
          ÉTAPE 4 — RÉSUMÉ & CLÔTURE
          ==================================================== */}
      {journee && step === 4 && recette && !cloturee && (
        <div className="card" style={{ textAlign: "center", maxWidth: "520px", margin: "0 auto" }}>
          <div className="cloture-sous-titre">Recette théorique nette</div>
          <div className="cloture-montant-final">{formatAr(recette.recette_theorique_nette)}</div>

          <div style={{ margin: "8px 0" }}>
            <button className="btn btn-sm btn-outline" onClick={() => setShowDetail(!showDetail)}>
              {showDetail ? "Masquer le détail" : "Voir le détail"}
            </button>
          </div>

          {showDetail && (
            <div style={{ background: "#fafaf7", border: "1px solid #e4e0d6", borderRadius: "8px", padding: "12px", marginBottom: "12px", textAlign: "left", fontSize: "13px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                <span>Ventes Stock</span>
                <span className="mono" style={{ color: "#2d5b4e" }}>{formatAr(recette.lignesStock?.reduce((s, l) => s + l.montant, 0) ?? 0)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid #e4e0d6" }}>
                <span>Ventes Tsaky</span>
                <span className="mono" style={{ color: "#b5562c" }}>{formatAr(recette.lignesTsaky?.reduce((s, l) => s + l.montant, 0) ?? 0)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid #e4e0d6", fontStyle: "italic" }}>
                <span>Dépenses</span>
                <span className="mono" style={{ color: "#a33b2b" }}>-{formatAr(recette.total_depenses)}</span>
              </div>
            </div>
          )}

          <div className="cloture-detail" style={{ margin: "12px 0" }}>
            <div className="cloture-detail-item">
              <div className="label">Recette brute</div>
              <div className="value">{formatAr(recette.recette_brute)}</div>
            </div>
            <div className="cloture-detail-item">
              <div className="label">Total dépenses</div>
              <div className="value" style={{ color: "#a33b2b" }}>-{formatAr(recette.total_depenses)}</div>
            </div>
          </div>

          <div className="cloture-saisie" style={{ margin: "20px 0" }}>
            <label>Argent réel compté</label>
            <input type="number" min="0" placeholder="0"
              value={argentReel} onChange={(e) => setArgentReel(e.target.value)}
              style={{ fontFamily: '"Fraunces", Georgia, serif', fontSize: "1.5rem", fontWeight: 700, textAlign: "center", padding: "10px", border: "1.5px solid #e4e0d6", borderRadius: "8px", width: "220px", background: "#fafaf7", color: "#1c1b19", fontVariantNumeric: "tabular-nums", outline: "none" }} />
          </div>

          {ecartPreview !== null ? (
            <div className={`cloture-ecart ${ecartPreview >= 0 ? "bonus" : "manque"}`}>
              {ecartPreview >= 0 ? "Bonus" : "Manque"} {Math.abs(ecartPreview).toLocaleString()} Ar
            </div>
          ) : (
            <div className="cloture-ecart attente" style={{ fontSize: "13px" }}>Entrez l'argent compté pour voir l'écart</div>
          )}

          <button className="btn btn-primary" onClick={() => setShowConfirm(true)}
            disabled={!argentReel || argentReel === "" || Number(argentReel) < 0}
            style={{ marginTop: "16px", width: "100%", maxWidth: "280px" }}>
            Clôturer la journée
          </button>
        </div>
      )}

      {/* ====================================================
          APRÈS CLÔTURE
          ==================================================== */}
      {cloturee && (
        <div className="card resume-final">
          <div className="statut-badge cloturee">Clôturée</div>
          <div className="grand-montant">{formatAr(cloturee.recette_theorique_nette)}</div>
          <div style={{ fontSize: "13px", color: "#888", marginBottom: "8px" }}>
            Argent compté : <strong>{formatAr(cloturee.argent_reel_compte)}</strong>
          </div>
          <div className={`ecart-message ${cloturee.ecart >= 0 ? "badge-bonus" : "badge-manque"}`}>
            {cloturee.ecart >= 0 ? "+" : ""}{cloturee.ecart.toLocaleString()} Ar
            <span style={{ fontFamily: "Inter", fontSize: "0.8rem", marginLeft: "0.5rem" }}>
              ({cloturee.ecart >= 0 ? "Bonus" : "Manque"})
            </span>
          </div>

          <div style={{ margin: "16px 0" }}>
            <button className="btn btn-sm btn-outline" onClick={() => setShowDetail(!showDetail)}>
              {showDetail ? "Masquer le détail" : "Voir le détail"}
            </button>
          </div>

          {showDetail && cloturee.lignesStock && (
            <div style={{ background: "#fafaf7", border: "1px solid #e4e0d6", borderRadius: "8px", padding: "12px", textAlign: "left", fontSize: "13px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0" }}>
                <span>Ventes Stock</span>
                <span className="mono" style={{ color: "#2d5b4e" }}>{formatAr(cloturee.lignesStock?.reduce((s, l) => s + l.montant, 0) ?? 0)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid #e4e0d6" }}>
                <span>Ventes Tsaky</span>
                <span className="mono" style={{ color: "#b5562c" }}>{formatAr(cloturee.lignesTsaky?.reduce((s, l) => s + l.montant, 0) ?? 0)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", borderTop: "1px solid #e4e0d6", fontStyle: "italic" }}>
                <span>Dépenses</span>
                <span className="mono" style={{ color: "#a33b2b" }}>-{formatAr(cloturee.total_depenses)}</span>
              </div>
            </div>
          )}

          <div className="step-nav" style={{ justifyContent: "center", marginTop: "20px" }}>
            <button className="btn" onClick={() => {
              setJournee(null); setCloturee(null); setRecette(null);
              setStep(0); setDepenses([]); setArgentReel("");
              setAchatsLogStock([]); setAchatsLogTsaky([]);
              setInvStock({}); setInvTsaky({});
              setVentesLogStock([]); setVentesLogTsaky([]);
              setCompMode(false); setCompIdx(0);
              setInvStockSaved(false); setInvTsakySaved(false);
              setShowDetail(false);
              loadJournee();
            }}>Nouvelle journée</button>
          </div>
        </div>
      )}
    </div>
  );
}
