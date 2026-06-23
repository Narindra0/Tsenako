import { useState, useEffect, useMemo, useRef } from "react";

/**
 * Autocomplete — champ de saisie prédictive pour sélectionner un produit.
 *
 * Props :
 *  - items        : tableau d'objets { id, nom, prix_unitaire, ... }
 *  - value        : ID actuellement sélectionné (ou "" / null)
 *  - onChange     : callback(id, item) appelé lors de la sélection
 *  - placeholder  : texte indicatif
 *  - usedIds      : tableau d'IDs à masquer (déjà sélectionnés dans la session)
 *  - formatItem   : (optionnel) fonction (item) => string pour le texte secondaire
 *  - accentColor  : couleur de focus (défaut #1c1b19)
 */
export default function Autocomplete({
  items,
  value,
  onChange,
  placeholder = "Rechercher...",
  usedIds = [],
  formatItem,
  accentColor = "#1c1b19",
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const ref = useRef(null);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === value),
    [items, value],
  );

  // Mettre à jour le champ quand la valeur change de l'extérieur
  useEffect(() => {
    if (value && selectedItem) {
      setQuery(selectedItem.nom);
    } else if (!value) {
      setQuery("");
    }
  }, [value, selectedItem]);

  // Filtrer les résultats
  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    let list = q
      ? items.filter((i) => i.nom.toLowerCase().includes(q))
      : items;
    if (usedIds.length > 0) {
      list = list.filter((i) => !usedIds.includes(i.id));
    }
    return list.slice(0, 10);
  }, [items, query, usedIds]);

  function handleSelect(item) {
    setQuery(item.nom);
    setIsOpen(false);
    setHighlightedIdx(-1);
    onChange(item.id, item);
  }

  function handleInputChange(e) {
    const val = e.target.value;
    setQuery(val);
    setIsOpen(true);
    setHighlightedIdx(-1);
    if (val !== (selectedItem?.nom ?? "")) {
      onChange(null, null);
    }
  }

  function handleFocus() {
    setIsOpen(true);
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && highlightedIdx >= 0 && filtered[highlightedIdx]) {
      e.preventDefault();
      handleSelect(filtered[highlightedIdx]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  }

  // Fermer au clic hors du composant
  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="autocomplete" ref={ref}>
      <input
        type="text"
        className="autocomplete-input"
        value={query}
        onChange={handleInputChange}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        style={{ borderColor: isOpen ? accentColor : undefined }}
      />

      {isOpen && (
        <div className="autocomplete-dropdown">
          {filtered.length === 0 ? (
            <div className="autocomplete-empty">Aucun résultat</div>
          ) : (
            filtered.map((item, idx) => (
              <div
                key={item.id}
                className={`autocomplete-item ${idx === highlightedIdx ? "highlighted" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(item);
                }}
                onMouseEnter={() => setHighlightedIdx(idx)}
              >
                <span className="autocomplete-item-name">{item.nom}</span>
                <span className="autocomplete-item-info">
                  {formatItem ? formatItem(item) : item.prix_unitaire ? `${item.prix_unitaire.toLocaleString()} Ar` : ""}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
