/**
 * Teksty strony głównej. Te same dane renderuje React (HeroCopy, HowItWorks) i plugin w vite.config.ts,
 * który przy buildzie wstawia statyczną wersję do index.html (dla wyszukiwarek i crawlerów AI bez JS).
 * Dlatego plik nie może importować niczego z Reacta ani MUI.
 */

/** Fragment tekstu; `bold` = pogrubienie w wersji React. */
export interface TextPart {
  text: string;
  bold?: boolean;
}

export const heroBadge = "Darmowe · open source · bez konta";

export const heroTitle = "Pobieranie faktur z KSeF";

export const heroTitleAccent = "jedną paczką";

export const heroLead: TextPart[] = [
  { text: "Wklej token, wybierz miesiąc i odbierz gotową paczkę " },
  { text: "ZIP", bold: true },
  { text: " w " },
  { text: "XML", bold: true },
  { text: " albo " },
  { text: "PDF", bold: true },
  { text: " – dla siebie lub księgowej. Bez rejestracji, bez instalowania, bez klikania po jednej fakturze." },
];

export const heroTrustPoints = [
  "Token szyfrowany w Twojej przeglądarce",
  "ZIP i PDF powstają lokalnie, serwer nie zapisuje faktur ani tokena",
  "Otwarty kod – sprawdzisz go na GitHubie",
] as const;

export const howItWorksTitle = { lead: "Trzy kroki.", accent: "Zero klikania", tail: "po jednej fakturze." } as const;

export const howItWorksSteps = [
  {
    title: "Wklej token KSeF",
    text: "Szyfrujemy go na Twoim komputerze, zanim cokolwiek wyślemy do sieci.",
  },
  {
    title: "Wybierz miesiąc",
    text: "Podaj NIP i okres – np. październik – oraz format: XML albo PDF.",
  },
  {
    title: "Odbierz paczkę ZIP",
    text: "Wszystkie faktury w jednym pliku, gotowe do wysłania księgowej.",
  },
] as const;

export const howItWorksBenefits = [
  {
    title: "Cały miesiąc jednym kliknięciem",
    text: "Zapomnij o przeklikiwaniu rządowych portali – wybierasz miesiąc i pobierasz wszystkie faktury naraz.",
  },
  {
    title: "Paczki ZIP",
    text: "Dostajesz od razu gotowy zbiór wszystkich dokumentów (XML lub PDF).",
  },
  {
    title: "Konwersja XML do PDF",
    text: "Automatycznie zamieniamy nieczytelne pliki w przyjazne dokumenty PDF.",
  },
] as const;
