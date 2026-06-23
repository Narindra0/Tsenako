import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navigation from "./components/Navigation";
import Dashboard from "./pages/Dashboard";
import MagasinsPage from "./pages/MagasinsPage";
import ProduitsStockPage from "./pages/ProduitsStockPage";
import JourneePage from "./pages/JourneePage";


function App() {
  const [magasinNom, setMagasinNom] = useState("");

  useEffect(() => {
    function update() {
      const id = localStorage.getItem("barako_magasin_id");
      if (id) {
        fetch(`/api/magasins/${id}`)
          .then((r) => r.json())
          .then((m) => setMagasinNom(m.nom))
          .catch(() => {});
      }
    }
    update();
    window.addEventListener("magasin-change", update);
    return () => window.removeEventListener("magasin-change", update);
  }, []);

  return (
    <BrowserRouter>
      <Navigation magasinNom={magasinNom} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/magasins" element={<MagasinsPage />} />
          <Route path="/stock" element={<ProduitsStockPage />} />
          <Route path="/journee" element={<JourneePage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;
