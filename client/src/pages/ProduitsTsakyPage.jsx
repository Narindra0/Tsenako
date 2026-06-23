import { useState, useEffect, useCallback } from "react";
import * as api from "../services/api";

export default function ProduitsTsakyPage() {
  const [produits, setProduits] = useState([]);
  const [magasinId, setMagasinId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [nom, setNom] = useState("");
  const [prix, setPrix] = useState("");
  const [entreeId, setEntreeId] = useState(null);
  const [entreeQte, setEntreeQte] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (!magasinId) return;
    api.tsaky.getAll(magasinId).then(setProduits).catch((e) => setError(e.message));
  }, [magasinId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const saved = localStorage.getItem("barako_magasin_id");
    if (saved) setMagasinId(Number(saved));
    const handler = (e) => setMagasinId(e.detail.id);
    window.addEventListener("magasin-change", handler);
    return () => window.removeEventListener("magasin-change", handler);
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await api.tsaky.create(magasinId, nom.trim(), Number(prix));
      setShowForm(false); setNom(""); setPrix("");
      load();
    } catch (err) { setError(err.message); }
  }

  async function handleEntree(id) {
    try {
      await api.tsaky.entree(id, Number(entreeQte));
      setEntreeId(null); setEntreeQte("");
      load();
    } catch (err) { setError(err.message); }
  }

  if (!magasinId) return (
    <div className="page"><h1>Tsaky</h1><div className="card empty-state"><p>Sélectionnez d'abord un magasin.</p></div></div>
  );

  return (
    <div className="page section-tsaky">
      <div className="page-header">
        <h1 style={{ borderLeft: "3px solid #b5562c", paddingLeft: "0.6rem" }}>Tsaky — produits du jour</h1>
        <button className="btn btn-tsaky" onClick={() => setShowForm(!showForm)}>
          {showForm ? "Annuler" : "+ Produit"}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {showForm && (
        <form onSubmit={handleCreate} className="card" style={{ padding: "1rem" }}>
          <div className="form-row">
            <input placeholder="Nom" value={nom} onChange={(e) => setNom(e.target.value)} required />
            <input type="number" min="1" placeholder="Prix (Ar)" value={prix} onChange={(e) => setPrix(e.target.value)} required className="input-sm" />
            <button type="submit" className="btn btn-tsaky btn-sm">Créer</button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Produit</th>
              <th>Prix</th>
              <th>Dispo</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {produits.length === 0 && (
              <tr><td colSpan="4" className="text-muted" style={{ padding: "1rem" }}>Aucun produit tsaky. Ajoutez-en un.</td></tr>
            )}
            {produits.map((p) => (
              <tr key={p.id}>
                <td>{p.nom}</td>
                <td className="mono">{p.prix_unitaire.toLocaleString()} Ar</td>
                <td><span className={`badge ${p.quantite_jour > 0 ? "badge-tsaky" : "badge-empty"}`}>{p.quantite_jour}</span></td>
                <td>
                  {entreeId === p.id ? (
                    <div className="inline-form">
                      <input type="number" min="1" placeholder="Qté" className="input-sm" value={entreeQte} onChange={(e) => setEntreeQte(e.target.value)} autoFocus />
                      <button className="btn btn-sm btn-tsaky" onClick={() => handleEntree(p.id)}>OK</button>
                      <button className="btn btn-sm btn-outline" onClick={() => setEntreeId(null)}>Annuler</button>
                    </div>
                  ) : (
                    <button className="btn btn-sm btn-tsaky" onClick={() => { setEntreeId(p.id); setEntreeQte(""); }}>+ Entrée</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
