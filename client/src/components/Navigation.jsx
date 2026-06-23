import { Link, useLocation, useNavigate } from "react-router-dom";
import useKeyBindings from "../hooks/useKeyBindings";

const links = [
  { path: "/",        label: "Tableau de bord", key: "1" },
  { path: "/stock",   label: "Stock",            key: "2" },
  { path: "/journee", label: "Journée",          key: "3" },
];

export default function Navigation({ magasinNom }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Raccourcis globaux : Alt+1/2/3 pour naviguer
  useKeyBindings({
    "alt+1": () => navigate("/"),
    "alt+2": () => navigate("/stock"),
    "alt+3": () => navigate("/journee"),
  });

  return (
    <nav className="nav" role="navigation" aria-label="Navigation principale">
      <div className="nav-links">
        {links.map((l) => (
          <Link
            key={l.path}
            to={l.path}
            className={`nav-link ${location.pathname === l.path ? "active" : ""}`}
            accessKey={l.key}
            title={`${l.label} (Alt+${l.key})`}
          >
            {l.label}
          </Link>
        ))}
      </div>
      {magasinNom && <span className="nav-magasin" aria-label={`Magasin actif : ${magasinNom}`}>{magasinNom}</span>}
    </nav>
  );
}
