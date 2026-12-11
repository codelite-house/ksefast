import { useEffect } from "react";

/**
 * Po wejściu z adresem `/#sekcja` (np. z poradnika) przewija do sekcji. Przeglądarka szuka jej
 * w statycznym HTML, zanim React wyrenderuje stronę, więc sama zostaje na górze.
 */
export const useScrollToHash = () => {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, []);
};
