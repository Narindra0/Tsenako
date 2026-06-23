import { useEffect, useRef } from "react";

/**
 * useKeyBindings — enregistre des raccourcis clavier à l'échelle d'un composant.
 *
 * @param {Object} bindings - Map de touches → callback
 * @param {Object} options
 * @param {boolean} options.enabled - Activer/désactiver (défaut true)
 *
 * Exemple :
 *   useKeyBindings({
 *     "Escape": handleCancel,
 *     "ctrl+n": handleNew,
 *     "ctrl+enter": handleSubmit,
 *     "/": () => searchRef.current?.focus(),
 *   });
 */
export default function useKeyBindings(bindings, { enabled = true } = {}) {
  // Utiliser une ref pour éviter de ré-enregistrer l'event listener à chaque render
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  useEffect(() => {
    if (!enabled) return;

    function handler(e) {
      const isInput = e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA";
      const isCtrl = e.ctrlKey || e.metaKey;

      // Construire la clé de combinaison
      let key = "";
      if (isCtrl) key += "ctrl+";
      key += e.key.toLowerCase();

      const currentBindings = bindingsRef.current;

      // Vérifier la combinaison exacte d'abord
      if (currentBindings[key]) {
        e.preventDefault();
        e.stopPropagation();
        currentBindings[key](e);
        return;
      }

      // Dans un input : ne rien faire pour les touches simples (sauf Escape)
      if (isInput && !isCtrl && e.key !== "Escape") return;

      // Touche simple
      if (currentBindings[e.key]) {
        e.preventDefault();
        e.stopPropagation();
        currentBindings[e.key](e);
      }
    }

    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [enabled]);
}
