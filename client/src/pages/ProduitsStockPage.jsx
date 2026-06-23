import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import * as api from "../services/api";
import useKeyBindings from "../hooks/useKeyBindings";

export default function ProduitsStockPage() {
  const [mode, setMode] = useState("stock"); // "stock" | "tsaky"
  const [produits, setProduits] = useState([]);
  const [categories, setCategories] = useState([]);
  const [magasinId, setMagasinId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [nom, setNom] = useState("");
  const [prix, setPrix] = useState("");
  const [isVrac, setIsVrac] = useState(false);
  const [isFractionne, setIsFractionne] = useState(false);
  const [categorieId, setCategorieId] = useState("");
  const [error, setError] = useState("");
  const searchRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [readOnly, setReadOnly] = useState(false);
  const [filtreCategorie, setFiltreCategorie] = useState("");
  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatNom, setNewCatNom] = useState("");

  // ── Édition produit ───────────────────────────
  const [editProduit, setEditProduit] = useState(null);
  const [editNom, setEditNom] = useState("");
  const [editPrix, setEditPrix] = useState("");

  // ── Sélection rapide de catégorie ─────────────
  const [catPickerId, setCatPickerId] = useState(null); // produitId dont le picker est ouvert
  const catPickerRef = useRef(null);

  // ── Saisie rapide ─────────────────────────────
  const [quickMode, setQuickMode] = useState(false);
  const [quickIdx, setQuickIdx] = useState(0);
  const [quickValues, setQuickValues] = useState({});
  const quickRefs = useRef({});

  const isStock = mode === "stock";
  const showVracOption = !isStock;
  const showFractionneOption = isStock;

  const load = useCallback(() => {
    if (!magasinId) return;
    const svc = isStock ? api.stock : api.tsaky;
    svc.getAll(magasinId).then(setProduits).catch((e) => setError(e.message));
  }, [magasinId, isStock]);

  const loadCategories = useCallback(() => {
    if (!magasinId) return;
    api.categories.getAll(magasinId).then(setCategories).catch(() => {});
  }, [magasinId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadCategories(); }, [loadCategories]);

  useKeyBindings({
    "/": () => { searchRef.current?.focus(); },
    "Escape": () => {
      if (searchQuery) setSearchQuery("");
      else if (catPickerId) setCatPickerId(null);
      else if (showForm) setShowForm(false);
      else if (editProduit) setEditProduit(null);
      else if (quickMode) setQuickMode(false);
      else if (readOnly) setReadOnly(false);
    },
    "ctrl+n": () => { if (!readOnly) setShowForm((s) => !s); },
    "ctrl+e": () => setReadOnly((r) => !r),
  });

  useEffect(() => {
    const saved = localStorage.getItem("barako_magasin_id");
    if (saved) setMagasinId(Number(saved));
    const handler = (e) => setMagasinId(e.detail.id);
    window.addEventListener("magasin-change", handler);
    return () => window.removeEventListener("magasin-change", handler);
  }, []);

  const produitsFiltres = useMemo(() => {
    let list = produits;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((p) => p.nom.toLowerCase().includes(q));
    }
    if (filtreCategorie) {
      const catId = Number(filtreCategorie);
      list = list.filter((p) => p.categorie_id === catId);
    }
    return list;
  }, [produits, searchQuery, filtreCategorie]);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      if (isStock) {
        const catId = categorieId ? Number(categorieId) : null;
        await api.stock.create(magasinId, nom.trim(), Number(prix), 0, isFractionne, catId);
      } else {
        const type = isVrac ? "vrac" : "normal";
        const p = isVrac ? 0 : Number(prix);
        await api.tsaky.create(magasinId, nom.trim(), p, 0, type);
      }
      setShowForm(false); setNom(""); setPrix(""); setIsVrac(false); setIsFractionne(false); setCategorieId("");
      load();
    } catch (err) { setError(err.message); }
  }

  async function handleAjouterCategorie(e) {
    e.preventDefault();
    setError("");
    try {
      await api.categories.create(magasinId, newCatNom.trim());
      setNewCatNom(""); setShowCatForm(false);
      loadCategories();
    } catch (err) { setError(err.message); }
  }

  function ouvrirEdit(p) {
    setEditProduit(p);
    setEditNom(p.nom);
    setEditPrix(String(p.prix_unitaire));
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setError("");
    try {
      const svc = isStock ? api.stock : api.tsaky;
      await svc.update(editProduit.id, editNom.trim(), Number(editPrix));
      setEditProduit(null);
      load();
    } catch (err) { setError(err.message); }
  }

  const [entreeId, setEntreeId] = useState(null);
  const [entreeQte, setEntreeQte] = useState("");

  async function handleEntree(id, qte) {
    try {
      const svc = isStock ? api.stock : api.tsaky;
      await svc.entree(id, Number(qte));
      load();
    } catch (err) { setError(err.message); }
  }

  function demarrerSaisieRapide() {
    setQuickMode(true);
    setQuickValues({});
    setQuickIdx(0);
  }

  useEffect(() => {
    if (!quickMode) return;
    const produitsActifs = produitsFiltres.filter(
      (p) => !(isStock && p.vente_fractionnee === 1) && !(!isStock && p.type === "vrac")
    );
    const p = produitsActifs[quickIdx];
    if (p && quickRefs.current[p.id]) {
      quickRefs.current[p.id].focus();
    }
  }, [quickMode, quickIdx, produitsFiltres, isStock]);

  async function handleQuickEntree(produitId, value) {
    setQuickValues((prev) => ({ ...prev, [produitId]: value }));
    const qte = Number(value);
    if (qte > 0) {
      try {
        const svc = isStock ? api.stock : api.tsaky;
        await svc.entree(produitId, qte);
      } catch (err) {
        setError(err.message);
        return;
      }
    }
    const produitsActifs = produitsFiltres.filter(
      (p) => !(isStock && p.vente_fractionnee === 1) && !(!isStock && p.type === "vrac")
    );
    const nextIdx = quickIdx + 1;
    if (nextIdx < produitsActifs.length) {
      setQuickIdx(nextIdx);
    } else {
      setQuickMode(false);
      setQuickValues({});
      load();
    }
  }

  function handleQuickKeyDown(e, produitId) {
    if (e.key === "Enter") {
      e.preventDefault();
      handleQuickEntree(produitId, e.target.value);
    }
  }

  // ── Assignation rapide de catégorie ────────────
  async function handleAssignerCategorie(produitId, nouvelleCategorieId) {
    setCatPickerId(null);
    try {
      await api.stock.update(produitId, undefined, undefined, undefined, nouvelleCategorieId || null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Fermer le picker de catégorie au clic extérieur
  useEffect(() => {
    function handleClick(e) {
      if (catPickerRef.current && !catPickerRef.current.contains(e.target)) {
        setCatPickerId(null);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function toggleMode(m) {
    setMode(m);
    setShowForm(false); setEntreeId(null); setEntreeQte(""); setError("");
    setIsVrac(false); setIsFractionne(false); setCategorieId("");
    setQuickMode(false); setQuickValues({});
  }

  const accentColor = isStock ? "#2d5b4e" : "#b5562c";
  const sectionClass = isStock ? "section-stock" : "section-tsaky";
  const btnClass = isStock ? "btn-stock" : "btn-tsaky";
  const badgeClass = isStock ? "badge-stock" : "badge-tsaky";
  const label = isStock ? "Stock — produits permanents" : "Tsaky — produits du jour";
  const qteLabel = isStock ? "Stock" : "Dispo";
  const qteField = isStock ? "quantite_stock" : "quantite_jour";
  const nbProduits = produitsFiltres.length;
  const totalProduits = produits.length;

  const produitsSaisieRapide = useMemo(
    () => produitsFiltres.filter(
      (p) => !(isStock && p.vente_fractionnee === 1) && !(!isStock && p.type === "vrac")
    ),
    [produitsFiltres, isStock]
  );

  const couleursCategorie = useMemo(() => {
    const palette = ["#5b7a9e", "#8b6f47", "#5f8b6b", "#9e6b7a", "#7a7a9e", "#6b8b7a"];
    const map = {};
    categories.forEach((c, i) => { map[c.id] = palette[i % palette.length]; });
    return map;
  }, [categories]);

  if (!magasinId) return (
    <div className="page">
      <div className="eyebrow">Produits</div>
      <h1 className="page-title">Sélectionnez un magasin</h1>
      <p className="page-sub">Allez dans le Tableau de bord pour choisir un magasin.</p>
    </div>
  );

  return (
    <div className={`page ${sectionClass}`}>
      {/* ── Switch + barre d'outils (sur une même ligne) ── */}
      <div className="stock-topbar">
        <div className="switch-produits">
          <button className={`switch-btn ${isStock ? "active" : ""}`}
            onClick={() => toggleMode("stock")}>
            <span className="switch-dot" /> Stock
          </button>
          <button className={`switch-btn ${!isStock ? "active" : ""}`}
            onClick={() => toggleMode("tsaky")}>
            <span className="switch-dot" /> Tsaky
          </button>
        </div>

        <div className="search-wrap">
          <svg className="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="8.5" cy="8.5" r="6" />
            <path d="M13 13l4 4" />
          </svg>
          <input type="text" className="search-input" ref={searchRef}
            placeholder={`Rechercher un ${isStock ? "produit" : "tsaky"}...`}
            value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          {searchQuery && <button className="search-clear" onClick={() => setSearchQuery("")}>✕</button>}
        </div>

        <div className="topbar-actions">
          {isStock && !readOnly && (
            <button className={`btn btn-sm toolbar-btn ${quickMode ? "btn-edit" : "btn-view"}`}
              onClick={() => { if (quickMode) { setQuickMode(false); setQuickValues({}); } else demarrerSaisieRapide(); }}
              title={quickMode ? "Quitter la saisie rapide" : "Saisie rapide d'entrées"}>
              <svg className="btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M4 4h12v12H4z" /><path d="M8 10l2 2 4-4" />
              </svg>
              {quickMode ? "Terminer" : "Rapide"}
            </button>
          )}
          <button className={`btn btn-sm toolbar-btn ${readOnly ? "btn-edit" : "btn-view"}`}
            onClick={() => { setReadOnly(!readOnly); setShowForm(false); setEntreeId(null); }}
            title={readOnly ? "Passer en mode édition" : "Passer en mode visualisation"}>
            <svg className="btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              {readOnly ? <path d="M12 3l4 4-9 9H3v-4l9-9z" /> : <><path d="M2.5 10a7.5 7.5 0 1115 0 7.5 7.5 0 01-15 0z" /><path d="M10 6.5v3.5l2.5 1.5" /></>}
            </svg>
            {readOnly ? "Modifier" : "Voir"}
          </button>
        </div>
      </div>

      {/* ── En-tête ── */}
      <div className="page-header">
        <h1 style={{ borderLeft: `3px solid ${accentColor}`, paddingLeft: "0.6rem" }}>{label}</h1>
        {!readOnly && !quickMode && (
          <button className={`btn ${btnClass}`} onClick={() => { setShowForm(!showForm); setIsVrac(false); setIsFractionne(false); setCategorieId(""); }}>
            {showForm ? "Annuler" : "+ Produit"}
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* ── Formulaire d'ajout ── */}
      {!readOnly && showForm && !quickMode && (
        <form onSubmit={handleCreate} className="card" style={{ padding: "1rem" }}>
          {showVracOption && (
            <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
              <button type="button" className={`btn btn-sm ${!isVrac ? btnClass : "btn-outline"}`}
                onClick={() => { setIsVrac(false); setPrix(""); }}>Normal</button>
              <button type="button" className={`btn btn-sm ${isVrac ? btnClass : "btn-outline"}`}
                onClick={() => { setIsVrac(true); setPrix("0"); }}>Vrac</button>
            </div>
          )}
          {showFractionneOption && (
            <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
              <button type="button" className={`btn btn-sm ${!isFractionne ? btnClass : "btn-outline"}`}
                onClick={() => setIsFractionne(false)}>Normal</button>
              <button type="button" className={`btn btn-sm ${isFractionne ? btnClass : "btn-outline"}`}
                onClick={() => setIsFractionne(true)}>Vente fractionnée</button>
            </div>
          )}
          <div className="form-row">
            <input placeholder="Nom" value={nom} onChange={(e) => setNom(e.target.value)} required />
            {isVrac ? (
              <span style={{ fontSize: "13px", color: "#8b6f47", fontStyle: "italic", padding: "0 8px" }}>
                Pas de prix fixe — Saisie du montant à l'inventaire
              </span>
            ) : (
              <input type="number" min="1" placeholder="Prix (Ar)" value={prix}
                onChange={(e) => setPrix(e.target.value)} required className="input-sm" />
            )}
            {showFractionneOption && categories.length > 0 && (
              <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)}
                style={{ padding: "10px 12px", border: "1.5px solid #e4e0d6", borderRadius: "8px", fontSize: "14px", background: "#fff" }}>
                <option value="">Sans catégorie</option>
                {categories.map((c) => (<option key={c.id} value={c.id}>{c.nom}</option>))}
              </select>
            )}
            {isFractionne && (
              <span style={{ fontSize: "13px", color: "#3a6b8c", fontStyle: "italic", padding: "0 8px" }}>
                Saisie du montant à l'inventaire
              </span>
            )}
            <button type="submit" className={`btn ${btnClass} btn-sm`}>Créer</button>
          </div>
        </form>
      )}

      {/* ── Indicateur de saisie rapide ── */}
      {quickMode && (
        <div className={`quick-bar ${sectionClass}`}>
          <div className="quick-bar-info">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M4 4h12v12H4z" /><path d="M8 10l2 2 4-4" />
            </svg>
            <span>
              Saisie rapide — produit <strong>{quickIdx + 1}/{produitsSaisieRapide.length}</strong>
              {quickIdx < produitsSaisieRapide.length && <> : <strong>{produitsSaisieRapide[quickIdx]?.nom}</strong></>}
            </span>
          </div>
          <span className="quick-bar-hint">Entrée = valider & suivre · Entrée vide = passer · Échap = quitter</span>
        </div>
      )}

      {/* ── Barre de filtres ── */}
      {isStock && (
        <div className="filter-bar">
          <div className="filter-group">
            <button className={`filter-chip ${!filtreCategorie ? "active" : ""}`}
              onClick={() => setFiltreCategorie("")}>Tous</button>
            {categories.map((c) => (
              <button key={c.id}
                className={`filter-chip ${filtreCategorie === String(c.id) ? "active" : ""}`}
                onClick={() => setFiltreCategorie(filtreCategorie === String(c.id) ? "" : String(c.id))}>
                <span className="chip-dot" style={{ background: couleursCategorie[c.id] }} />{c.nom}
              </button>
            ))}
          </div>
          {!readOnly && !quickMode && (
            <div className="filter-actions">
              {!showCatForm ? (
                <button className="btn btn-sm btn-outline" onClick={() => setShowCatForm(true)}>+ Catégorie</button>
              ) : (
                <form className="inline-form" onSubmit={handleAjouterCategorie}>
                  <input placeholder="Nom" value={newCatNom}
                    onChange={(e) => setNewCatNom(e.target.value)} required style={{ width: "150px" }} />
                  <button type="submit" className="btn btn-sm btn-outline">Créer</button>
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => { setShowCatForm(false); setNewCatNom(""); }}>Annuler</button>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {(searchQuery || filtreCategorie) && (
        <div className="search-count">{nbProduits} résultat{nbProduits > 1 ? "s" : ""} sur {totalProduits}</div>
      )}

      {/* ── Tableau ── */}
      <div className="table-wrap">
        <table className={`table ${quickMode ? "table-quick" : ""}`}>
          <thead>
            <tr>
              <th>Produit</th>
              {isStock && <th>Catégorie</th>}
              <th>Prix</th>
              <th>{qteLabel}</th>
              {!readOnly && !quickMode && <th style={{ width: "1%" }}></th>}
              {quickMode && <th style={{ width: "160px" }}>Entrée</th>}
            </tr>
          </thead>
          <tbody>
            {produitsFiltres.length === 0 && (
              <tr>
                <td colSpan={readOnly ? (isStock ? "4" : "3") : (isStock ? "5" : "4")} className="text-muted" style={{ padding: "1rem" }}>
                  {searchQuery || filtreCategorie
                    ? `Aucun résultat pour "${searchQuery}"${filtreCategorie ? " dans cette catégorie" : ""}.`
                    : `Aucun produit ${isStock ? "stock" : "tsaky"}. Ajoutez-en un.`}
                </td>
              </tr>
            )}
            {produitsFiltres.map((p) => {
              const estVrac = !isStock && p.type === "vrac";
              const estFractionne = isStock && p.vente_fractionnee === 1;
              const catNom = p.categorie_nom;
              const catCouleur = couleursCategorie[p.categorie_id] || "#999";
              const estActifQuick = quickMode && produitsSaisieRapide[quickIdx]?.id === p.id;
              const peutAvoirEntree = !estVrac && !estFractionne;

              return (
                <tr key={p.id}
                  className={`${readOnly ? "row-readonly" : ""} ${estVrac ? "inv-vrac-row" : ""} ${estFractionne ? "inv-fractionne-row" : ""} ${estActifQuick ? "quick-active-row" : ""} ${quickMode && !peutAvoirEntree ? "quick-disabled-row" : ""}`}>
                  <td>
                    <span className="product-name">{p.nom}</span>
                    {estVrac && <span className="badge-vrac" style={{ marginLeft: "6px" }}>Vrac</span>}
                    {estFractionne && <span className="badge-fractionne" style={{ marginLeft: "6px" }}>Fractionné</span>}
                  </td>
                  {isStock && (
                    <td className="cell-categorie">
                      {catNom ? (
                        <span className="badge-categorie" style={{ background: catCouleur + "18", color: catCouleur, borderColor: catCouleur + "30" }}>{catNom}</span>
                      ) : !readOnly ? (
                        <span className="cat-picker-trigger" onClick={() => setCatPickerId(p.id)}>
                          <span className="cat-picker-placeholder">—</span>
                          <svg className="cat-picker-plus" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="M8 3v10M3 8h10" />
                          </svg>
                        </span>
                      ) : (
                        <span className="text-muted" style={{ fontSize: "12px" }}>—</span>
                      )}
                      {catPickerId === p.id && (
                        <div className="cat-picker-dropdown" ref={catPickerRef}>
                          {categories.map((c) => (
                            <button key={c.id} className="cat-picker-item"
                              onClick={() => handleAssignerCategorie(p.id, c.id)}>
                              <span className="chip-dot" style={{ background: couleursCategorie[c.id] }} />
                              {c.nom}
                            </button>
                          ))}
                          {p.categorie_id && (
                            <button className="cat-picker-item cat-picker-item-remove"
                              onClick={() => handleAssignerCategorie(p.id, null)}>
                              Retirer la catégorie
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  )}
                  <td className="mono">
                    {estVrac ? <span style={{ color: "#8b6f47", fontStyle: "italic" }}>Libre</span>
                      : `${p.prix_unitaire.toLocaleString()} Ar`}
                  </td>
                  <td>
                    {estVrac ? <span className="badge badge-empty" style={{ fontStyle: "italic" }}>—</span>
                      : <span className={`badge ${p[qteField] > 0 ? badgeClass : "badge-empty"}`}>{p[qteField]}</span>}
                  </td>
                  {!readOnly && !quickMode && (
                    <td>
                      <div className="cell-actions">
                        {peutAvoirEntree ? (
                          entreeId === p.id ? (
                            <div className="inline-form">
                              <input type="number" min="0" step="any" placeholder="Qté" className="input-sm"
                                value={entreeQte} onChange={(e) => setEntreeQte(e.target.value)} autoFocus />
                              <button className={`btn btn-sm ${btnClass}`} onClick={() => { handleEntree(p.id, entreeQte); setEntreeId(null); setEntreeQte(""); }}>OK</button>
                              <button className="btn btn-sm btn-outline" onClick={() => setEntreeId(null)}>Annuler</button>
                            </div>
                          ) : (
                            <button className={`btn btn-sm ${btnClass} btn-entree`}
                              onClick={() => { setEntreeId(p.id); setEntreeQte(""); }}>+</button>
                          )
                        ) : (
                          <span className="text-muted" style={{ fontSize: "12px" }}>
                            {estVrac ? "Vrac" : estFractionne ? "Fractionné" : ""}
                          </span>
                        )}
                        <button className="btn btn-icon-only btn-edit-icon" title="Modifier le produit"
                          onClick={() => ouvrirEdit(p)}>
                          <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                            <path d="M12 3l4 4-9 9H3v-4l9-9z" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  )}
                  {quickMode && (
                    <td>
                      {peutAvoirEntree ? (
                        <input ref={(el) => { quickRefs.current[p.id] = el; }}
                          type="number" min="0" step="any"
                          className={`quick-input ${estActifQuick ? "quick-input-active" : ""}`}
                          placeholder={estActifQuick ? "Qté + Entrée" : "—"}
                          defaultValue={quickValues[p.id] || ""}
                          onKeyDown={(e) => { if (estActifQuick) handleQuickKeyDown(e, p.id); }}
                          disabled={!estActifQuick} autoFocus={estActifQuick} />
                      ) : (
                        <span className="text-muted" style={{ fontSize: "12px" }}>—</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Modal d'édition ── */}
      {editProduit && (
        <div className="modal-overlay" onClick={() => setEditProduit(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>Modifier le produit</h3>
            <form onSubmit={handleSaveEdit} className="modal-form">
              <label>Nom<input value={editNom} onChange={(e) => setEditNom(e.target.value)} required /></label>
              <label>Prix (Ar)<input type="number" min="1" value={editPrix} onChange={(e) => setEditPrix(e.target.value)} required /></label>
              <div className="modal-actions">
                <button type="button" className="btn btn-sm btn-outline" onClick={() => setEditProduit(null)}>Annuler</button>
                <button type="submit" className={`btn btn-sm ${btnClass}`}>Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
