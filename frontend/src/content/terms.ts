import { OPERATOR, PRIVACY_POLICY_PATH, type PolicySection } from "./privacyPolicy";

export const TERMS_PATH = "/regulamin";

export const TERMS_UPDATED = "2026-12-14";

/** Kotwica rozdziału z warunkami powierzenia – link z polityki prywatności i z formularza. */
export const DPA_SECTION_ID = "powierzenie";

/**
 * Regulamin usługi świadczonej drogą elektroniczną (art. 8 ustawy o ŚUDE) wraz z umową powierzenia
 * przetwarzania danych z faktur (art. 28 ust. 3 RODO). Akceptacja: kliknięcie przycisku pobierania.
 * Elementy obowiązkowe: art. 8 ust. 3 ŚUDE (rodzaj usług, wymagania techniczne, zakaz treści bezprawnych,
 * zawarcie i rozwiązanie umowy, reklamacje), art. 6 ŚUDE (zagrożenia), art. 28 ust. 3 RODO (rozdz. 6).
 */
export const termsSections: PolicySection[] = [
  {
    title: "1. Postanowienia ogólne",
    paragraphs: [
      `Regulamin określa zasady korzystania z serwisu ksefast.pl (dalej: „Serwis”). Usługodawcą jest ${OPERATOR.name} (marka ${OPERATOR.brand}), ${OPERATOR.address}, NIP ${OPERATOR.nip}, e-mail ${OPERATOR.email}.`,
      "Serwis udostępnia bezpłatnie, bez zakładania konta, dwie usługi: pobranie faktur z Krajowego Systemu e-Faktur (KSeF) w paczce ZIP oraz zamianę plików XML faktur na PDF. Zamiana XML na PDF odbywa się w całości w Twojej przeglądarce – pliki nie trafiają na nasz serwer.",
      "Umowa o korzystanie z usługi pobierania faktur zostaje zawarta z chwilą kliknięcia przycisku pobierania i wygasa po zakończeniu pobierania; możesz ją rozwiązać w każdej chwili, zamykając kartę przeglądarki. Kliknięcie oznacza akceptację Regulaminu, w tym warunków powierzenia danych z rozdziału 6.",
    ],
  },
  {
    title: "2. Wymagania techniczne i bezpieczeństwo",
    paragraphs: [
      "Do korzystania z Serwisu potrzebujesz aktualnej przeglądarki internetowej z włączonym JavaScriptem i połączenia z internetem, a do pobierania faktur – tokena KSeF z uprawnieniem do przeglądania faktur firmy, której faktury pobierasz.",
      "Korzystanie z usług przez internet wiąże się z ryzykiem, m.in. złośliwego oprogramowania, podszywania się pod serwisy (phishing) i przechwycenia danych w niezabezpieczonej sieci. Żeby je ograniczyć:",
    ],
    bullets: [
      "sprawdzaj, czy adres strony to https://ksefast.pl – nigdy nie wysyłamy linków z prośbą o podanie tokena,",
      "traktuj token KSeF jak hasło: nie przesyłaj go e-mailem ani komunikatorem, przechowuj w menedżerze haseł, a utracony unieważnij w Aplikacji Podatnika KSeF,",
      "korzystaj z aktualnej przeglądarki i systemu z ochroną antywirusową, unikaj publicznych komputerów.",
    ],
  },
  {
    title: "3. Zasady korzystania",
    paragraphs: ["Korzystając z Serwisu:"],
    bullets: [
      "używasz wyłącznie tokenów KSeF, do których masz uprawnienia, i pobierasz tylko faktury, do których masz prawo dostępu,",
      "nie podejmujesz działań zakłócających działanie Serwisu lub KSeF, w tym zautomatyzowanych zapytań ponad limity KSeF,",
      "nie przekazujesz przez Serwis treści o charakterze bezprawnym.",
    ],
  },
  {
    title: "4. Odpowiedzialność",
    paragraphs: [
      "KSeF prowadzi Ministerstwo Finansów. Nie odpowiadamy za jego dostępność, limity zapytań ani treść faktur zapisanych w KSeF.",
      "Pliki PDF tworzone w Serwisie są wizualizacją faktury. Dokumentem wiążącym pozostaje plik XML pobrany z KSeF.",
      "Dokładamy starań, żeby Serwis działał poprawnie i bez przerw, ale usługa jest bezpłatna i może być czasowo niedostępna, np. z powodu prac technicznych. Wobec przedsiębiorców wyłączamy odpowiedzialność za utracone korzyści, w granicach dopuszczonych przez prawo. Postanowienie to nie dotyczy konsumentów ani osób prowadzących jednoosobową działalność, dla których umowa nie ma charakteru zawodowego (art. 385⁵ Kodeksu cywilnego), i nie wyłącza odpowiedzialności za szkodę wyrządzoną umyślnie.",
    ],
  },
  {
    title: "5. Reklamacje",
    paragraphs: [
      `Reklamacje dotyczące Serwisu wysyłaj na ${OPERATOR.email} albo przez formularz kontaktowy. Opisz, czego dotyczy problem, i podaj adres, na który mamy odpowiedzieć. Odpowiadamy w ciągu 14 dni od otrzymania reklamacji.`,
      "Konsument może też skorzystać z pozasądowych sposobów rozpatrywania sporów, np. pomocy miejskiego lub powiatowego rzecznika konsumentów albo wojewódzkiego inspektoratu Inspekcji Handlowej.",
    ],
  },
  {
    id: DPA_SECTION_ID,
    title: "6. Powierzenie przetwarzania danych z faktur (art. 28 RODO)",
    paragraphs: [
      "Ten rozdział jest umową powierzenia przetwarzania danych osobowych w rozumieniu art. 28 ust. 3 RODO. Zawierasz ją jako administrator danych zawartych w Twoich fakturach („Ty”), a my działamy jako podmiot przetwarzający. Jeśli pobierasz faktury klienta, np. jako biuro rachunkowe, sam jesteś podmiotem przetwarzającym, a my – dalszym podmiotem przetwarzającym; zapewniasz wtedy, że umowa z Twoim klientem pozwala korzystać z takich narzędzi.",
      "Przedmiot i cel: pobranie wskazanych przez Ciebie faktur z KSeF i przekazanie ich do Twojej przeglądarki. Charakter: pośredniczenie w połączeniu z KSeF – przesyłanie danych bez ich utrwalania. Czas trwania: czas pojedynczego pobierania.",
      "Rodzaj danych: dane zawarte w fakturach, w szczególności imiona i nazwiska, nazwy firm, adresy, NIP, numery rachunków bankowych oraz dane o transakcjach. Kategorie osób: sprzedawcy, nabywcy i inne osoby wskazane na fakturach.",
      "Zobowiązujemy się:",
    ],
    bullets: [
      "przetwarzać dane wyłącznie na Twoje udokumentowane polecenie – poleceniem jest uruchomienie pobierania z wybranymi parametrami – chyba że obowiązek przetwarzania nakłada na nas prawo; wtedy poinformujemy Cię o tym, o ile prawo tego nie zabrania,",
      "dopuszczać do danych tylko osoby upoważnione i zobowiązane do zachowania poufności,",
      "stosować środki bezpieczeństwa z art. 32 RODO, w szczególności: szyfrowanie połączeń (TLS), szyfrowanie tokena KSeF w przeglądarce, brak zapisu faktur na dysku i w bazie danych, brak treści faktur w logach, odseparowanie serwera od innych usług regułami sieciowymi i bieżące aktualizacje oprogramowania,",
      "korzystać z dalszych podmiotów przetwarzających tylko na zasadach opisanych niżej,",
      "pomagać Ci, w miarę możliwości i z uwzględnieniem tego, że nie przechowujemy danych, w realizacji praw osób, których dane dotyczą, oraz obowiązków z art. 32–36 RODO,",
      "zgłaszać naruszenia ochrony danych bez zbędnej zwłoki, nie później niż w ciągu 48 godzin od ich stwierdzenia. Ponieważ nie znamy Twojej tożsamości, zgłoszenie publikujemy na stronie ksefast.pl, a jeśli podałeś nam adres e-mail – wysyłamy je także na ten adres,",
      "nie zatrzymywać danych po zakończeniu pobierania – dane są usuwane z pamięci serwera wraz z zakończeniem żądania, więc nie ma czego zwracać ani usuwać później,",
      "udostępniać informacje potrzebne do wykazania spełnienia obowiązków z art. 28 RODO i umożliwić audyt. Kod Serwisu jest publiczny w repozytorium na GitHubie. Audyt zgłoś e-mailem z co najmniej 14-dniowym wyprzedzeniem; przeprowadzasz go na własny koszt i w sposób nienaruszający bezpieczeństwa Serwisu.",
    ],
  },
  {
    title: "7. Dalsze podmioty przetwarzające",
    paragraphs: [
      "Udzielasz nam ogólnej zgody na korzystanie z dalszych podmiotów przetwarzających. Obecnie jest to wyłącznie Contabo GmbH (Niemcy) – dostawca serwerów, na których działa Serwis, w Unii Europejskiej. Nie przekazujemy danych poza Europejski Obszar Gospodarczy.",
      "O planowanej zmianie dalszego podmiotu przetwarzającego informujemy, aktualizując Regulamin co najmniej 14 dni przed zmianą. Jeśli się na nią nie zgadzasz, możesz zgłosić sprzeciw e-mailem i przestać korzystać z Serwisu; możesz też uruchomić KSeFast u siebie albo użyć CLI, które łączy się z KSeF bezpośrednio.",
      "Dalszy podmiot przetwarzający jest związany obowiązkami ochrony danych nie mniejszymi niż opisane w rozdziale 6.",
    ],
  },
  {
    title: "8. Postanowienia końcowe",
    paragraphs: [
      `Zasady przetwarzania danych, dla których jesteśmy administratorem (formularz kontaktowy, logi techniczne), opisuje polityka prywatności: ksefast.pl${PRIVACY_POLICY_PATH}.`,
      "Możemy zmienić Regulamin z ważnych przyczyn, np. zmiany przepisów lub zakresu usług. Zmiana obowiązuje od pobierania rozpoczętego po jej opublikowaniu; pobierania rozpoczęte wcześniej podlegają dotychczasowej wersji.",
      "W sprawach nieuregulowanych stosuje się prawo polskie, w szczególności ustawę o świadczeniu usług drogą elektroniczną, Kodeks cywilny i RODO.",
    ],
  },
];
