import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import * as api from "../services/api";

function formatAr(n) {
  if (n == null || isNaN(n)) return "—";
  return Number(n).toLocaleString() + " Ar";
}

const JOURS_LABEL = { lun: "Lun", mar: "Mar", mer: "Mer", jeu: "Jeu", ven: "Ven", sam: "Sam", dim: "Dim" };

export default function Dashboard() {
  const [magasins, setMagasins] = useState([]);
  const [selected, setSelected] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Charger magasins
  useEffect(() => {
    api.magasins
      .getAll()
      .then((data) => {
        setMagasins(data);
        if (data.length > 0) {
          const saved = localStorage.getItem("barako_magasin_id");
          const found = saved ? data.find((m) => m.id === Number(saved)) : null;
          const magasin = found ?? data[0];
          setSelected(magasin);
          localStorage.setItem("barako_magasin_id", String(magasin.id));
          window.dispatchEvent(new CustomEvent("magasin-change", { detail: magasin }));
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // Charger stats quand le magasin change
  useEffect(() => {
    if (!selected) return;
    api.dashboard.getStats(selected.id).then(setStats).catch(() => {});
  }, [selected]);

  function selectMagasin(m) {
    setSelected(m);
    localStorage.setItem("barako_magasin_id", String(m.id));
    window.dispatchEvent(new CustomEvent("magasin-change", { detail: m }));
  }

  if (loading)
    return (
      <div className="page" style={{ textAlign: "center", paddingTop: "3rem", color: "#aaa" }}>
        Chargement...
      </div>
    );

  if (magasins.length === 0) {
    return (
      <div className="page">
        <h1 className="page-title">Bar-Ako</h1>
        <div className="card empty-state">
          <p>Bienvenue ! Créez votre premier magasin pour commencer.</p>
          <button
            className="btn btn-primary"
            onClick={() => {
              api.magasins.create("Magasin A").then((m) => {
                localStorage.setItem("barako_magasin_id", String(m.id));
                window.dispatchEvent(new CustomEvent("magasin-change", { detail: m }));
                window.location.reload();
              });
            }}
          >
            Commencer
          </button>
        </div>
      </div>
    );
  }

  const maxHebdo = Math.max(...(stats?.hebdo?.map((h) => h.recette_nette) ?? [0]), 1);

  return (
    <div className="page">
      <h1 className="page-title">Tableau de bord</h1>

      {/* ── Sélecteur magasin ─────────────────────── */}
      <div
        className="magasin-selector"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "24px",
          padding: "12px 16px",
          background: "#fff",
          border: "1.5px solid #e4e0d6",
          borderRadius: "10px",
        }}
      >
        <label style={{ fontSize: "13px", fontWeight: 600, color: "#5c5a54" }}>Magasin</label>
        <select
          value={selected?.id ?? ""}
          onChange={(e) => {
            const m = magasins.find((m) => m.id === Number(e.target.value));
            if (m) selectMagasin(m);
          }}
          style={{
            padding: "8px 12px",
            border: "1.5px solid #e4e0d6",
            borderRadius: "8px",
            fontFamily: "Inter, sans-serif",
            fontSize: "14px",
            background: "#fafaf7",
            flex: 1,
          }}
        >
          {magasins.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </select>
      </div>

      {/* ── Grille de stats ───────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "12px",
          marginBottom: "24px",
        }}
      >
        {/* CA Aujourd'hui */}
        <div className="stat-card stat-card-stock">
          <div className="stat-card-bg" />
          <div className="stat-label">Aujourd'hui</div>
          <div className="stat-value" style={{ color: stats?.aujourdHui?.statut === "en_cours" ? "var(--color-stock)" : "var(--color-text)" }}>
            {formatAr(stats?.aujourdHui?.recette_theorique_nette ?? 0)}
          </div>
          <div className="stat-sub">
            {stats?.aujourdHui?.statut === "en_cours" ? "En cours"
             : stats?.aujourdHui?.statut === "cloturee" ? "Clôturée"
             : "Pas encore ouverte"}
          </div>
        </div>

        {/* CA Mois */}
        <div className="stat-card stat-card-sapphire">
          <div className="stat-card-bg" />
          <div className="stat-label">Ce mois</div>
          <div className="stat-value">
            {formatAr(stats?.mois?.recette_nette ?? 0)}
          </div>
          <div className="stat-sub">
            {stats?.mois?.nb_journees ?? 0} journées
          </div>
        </div>

        {/* Dernière clôture */}
        <div className="stat-card stat-card-amber">
          <div className="stat-card-bg" />
          <div className="stat-label">Dernière clôture</div>
          <div className="stat-value" style={{ fontSize: "1.1rem" }}>
            {stats?.derniereCloture ? formatAr(stats.derniereCloture.recette_theorique_nette) : "—"}
          </div>
          <div className="stat-sub">
            {stats?.derniereCloture ? (
              <span className={`badge ${stats.derniereCloture.ecart >= 0 ? "badge-bonus" : "badge-manque"}`} style={{ fontSize: "10px" }}>
                {stats.derniereCloture.ecart >= 0 ? "Bonus" : "Manque"} {Math.abs(stats.derniereCloture.ecart).toLocaleString()} Ar
              </span>
            ) : (
              <span style={{ color: "#aaa" }}>Aucune</span>
            )}
          </div>
        </div>

        {/* Produits */}
        <div className="stat-card stat-card-coral">
          <div className="stat-card-bg" />
          <div className="stat-label">Produits</div>
          <div className="stat-value">
            {(stats?.totalProduits?.stock ?? 0) + (stats?.totalProduits?.tsaky ?? 0)}
          </div>
          <div className="stat-sub">
            <span className="badge badge-stock" style={{ fontSize: "10px", marginRight: "4px" }}>{stats?.totalProduits?.stock ?? 0} Stock</span>
            <span className="badge badge-tsaky" style={{ fontSize: "10px" }}>{stats?.totalProduits?.tsaky ?? 0} Tsaky</span>
          </div>
        </div>
      </div>

      {/* ── Courbe hebdo (barres CSS) ─────────────── */}
      <div className="card" style={{ padding: "24px" }}>
        <h2 style={{ marginBottom: "20px" }}>Ventes de la semaine</h2>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            gap: "8px",
            height: "120px",
          }}
        >
          {stats?.hebdo?.map((h, i) => {
            const hauteur = h.recette_nette > 0 ? Math.max((h.recette_nette / maxHebdo) * 100, 4) : 4;
            const estAujourdhui = i === stats.hebdo.length - 1;
            return (
              <div
                key={h.date}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "4px",
                  height: "100%",
                  justifyContent: "flex-end",
                }}
              >
                {/* Montant */}
                <div
                  style={{
                    fontSize: "10px",
                    color: "#5c5a54",
                    fontWeight: 600,
                    fontFamily: '"Fraunces", Georgia, serif',
                    marginBottom: "2px",
                  }}
                >
                  {h.recette_nette > 0 ? h.recette_nette.toLocaleString() : ""}
                </div>
                {/* Barre */}
                <div
                  style={{
                    width: "100%",
                    maxWidth: "40px",
                    height: `${hauteur}%`,
                    background: estAujourdhui ? "#1c1b19" : "#2d5b4e",
                    borderRadius: "4px 4px 0 0",
                    opacity: h.recette_nette > 0 ? 1 : 0.15,
                    transition: "height 0.3s ease",
                    minHeight: "4px",
                  }}
                />
                {/* Jour */}
                <div style={{ fontSize: "10px", color: "#5c5a54", fontWeight: 500 }}>
                  {JOURS_LABEL[h.jour] || h.jour}
                </div>
              </div>
            );
          })}
        </div>

        {/* Légende mois */}
        <div style={{ textAlign: "center", marginTop: "16px", fontSize: "12px", color: "#aaa" }}>
          {stats?.mois?.nb_journees > 0 && (
            <span>
              <strong style={{ color: "#1c1b19" }}>{formatAr(stats.mois.recette_nette)}</strong> de CA net ce mois
              {" · "}
              <strong style={{ color: "#a33b2b" }}>-{formatAr(stats.mois.total_depenses)}</strong> de dépenses
            </span>
          )}
        </div>
      </div>

      {/* ── Actions rapides ────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "12px",
        }}
      >
        <div
          className="card card-stock-accent"
          style={{ textAlign: "center", padding: "20px", cursor: "pointer" }}
          onClick={() => navigate("/journee")}
        >
          <div style={{ fontFamily: '"Fraunces", Georgia, serif', fontSize: "1.1rem", fontWeight: 600, marginBottom: "4px" }}>
            Journée
          </div>
          <div style={{ fontSize: "12px", color: "#5c5a54", marginBottom: "12px" }}>
            Ouvrir ou continuer la clôture du jour
          </div>
          <button className="btn btn-primary btn-sm">Ouvrir</button>
        </div>

        <div
          className="card card-tsaky-accent"
          style={{ textAlign: "center", padding: "20px", cursor: "pointer" }}
          onClick={() => navigate("/stock")}
        >
          <div style={{ fontFamily: '"Fraunces", Georgia, serif', fontSize: "1.1rem", fontWeight: 600, marginBottom: "4px" }}>
            Stock
          </div>
          <div style={{ fontSize: "12px", color: "#5c5a54", marginBottom: "12px" }}>
            Gérer les produits permanents
          </div>
          <button className="btn btn-stock btn-sm">Gérer</button>
        </div>

        <div
          className="card card-no-accent"
          style={{
            textAlign: "center",
            padding: "20px",
            cursor: "pointer",
            transition: "border-color 0.15s",
            borderStyle: "dashed",
            gridColumn: "1 / -1",
          }}
          onClick={() => {
            const nom = prompt("Nom du nouveau magasin :");
            if (nom && nom.trim()) {
              api.magasins.create(nom.trim()).then((m) => {
                setMagasins([...magasins, m]);
                selectMagasin(m);
              });
            }
          }}
        >
          <div style={{ fontFamily: '"Fraunces", Georgia, serif', fontSize: "1rem", fontWeight: 600, marginBottom: "4px" }}>
            + Nouveau magasin
          </div>
          <div style={{ fontSize: "12px", color: "#5c5a54" }}>
            Ajouter un magasin à gérer
          </div>
        </div>
      </div>
    </div>
  );
}
