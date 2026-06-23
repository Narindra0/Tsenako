import { useState, useEffect } from "react";
import * as api from "../services/api";

export default function MagasinsPage() {
  const [magasins, setMagasins] = useState([]);
  const [nom, setNom] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.magasins.getAll().then(setMagasins).catch(console.error);
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      const m = await api.magasins.create(nom.trim());
      setMagasins([...magasins, m]);
      setNom("");
      localStorage.setItem("barako_magasin_id", String(m.id));
      window.dispatchEvent(new CustomEvent("magasin-change", { detail: m }));
    } catch (err) {
      setError(err.message);
    }
  }

  function setActif(m) {
    localStorage.setItem("barako_magasin_id", String(m.id));
    window.dispatchEvent(new CustomEvent("magasin-change", { detail: m }));
  }

  return (
    <div className="page">
      <h1>Magasins</h1>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleCreate} className="inline-form" style={{ marginBottom: "1rem" }}>
        <input
          type="text"
          placeholder="Nom du magasin"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          required
        />
        <button type="submit" className="btn btn-primary">Ajouter</button>
      </form>

      <div className="list">
        {magasins.length === 0 && <p className="text-muted" style={{ padding: "1rem" }}>Aucun magasin créé.</p>}
        {magasins.map((m) => (
          <div key={m.id} className="list-item">
            <span>{m.nom}</span>
            <button className="btn btn-sm btn-outline" onClick={() => setActif(m)}>
              Sélectionner
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
