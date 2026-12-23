# Changelog

Wszystkie istotne zmiany w projekcie są dokumentowane w tym pliku.

Format oparty na [Keep a Changelog](https://keepachangelog.com/pl/1.0.0/).

---

## [Nieudostępnione]

### Bezpieczeństwo

- Endpointy przekazywane do KSeF (`/api/security`, `/api/auth`, `/api/invoices`) mają limit 300 żądań na minutę z jednego adresu; po przekroczeniu `429` z `Retry-After`. Wcześniej limit miał tylko formularz kontaktowy

### Dodano

- SEO pod „pobierz fakturę z KSeF” / „faktury z KSeF do pobrania”: poradnik `/pobierz-fakture-z-ksef` (jedna faktura w Aplikacji Podatnika, kod QR albo cały miesiąc w ZIP), pytanie FAQ „Jak pobrać faktury z KSeF?”, title strony głównej zaczyna się od „Faktury z KSeF do pobrania”. Każdy poradnik ma pole `updated`: widoczną datę aktualizacji, JSON-LD `Article` (`dateModified`) i `BreadcrumbList` w `<head>` statycznego HTML oraz `<lastmod>` w `sitemap.xml`
- Testy jednostkowe frontendu (Vitest, `npm run test` w `frontend/`, odpalane w CI): zabezpieczenie `zestawienie.csv` przed wstrzyknięciem formuł (`csvCell`, `buildSummaryCsv` – apostrof, cytowanie, ujemne kwoty korekt, „NIE POBRANO”, sortowanie paczki zakup + sprzedaż) oraz bramkowanie kodu QR w konwerterze XML → PDF (QR tylko z numerem KSeF w nazwie pliku, NIP-em sprzedawcy i datą `P_1` w formacie RRRR-MM-DD; odrzucanie plików ponad 5 MB i plików niebędących fakturą; polski komunikat zamiast błędu generatora)
- Regulamin `/regulamin` (`frontend/src/content/terms.ts`) z umową powierzenia przetwarzania danych z faktur (art. 28 ust. 3 RODO, rozdział `#powierzenie`) i listą dalszych podmiotów przetwarzających (Contabo). Akceptacja kliknięciem przycisku pobierania – informacja z linkami pod przyciskiem. Polityka prywatności (pkt 3) odsyła do warunków powierzenia; link w stopce, w statycznym HTML i w sitemapie. Regulamin spełnia też wymogi ustawy o świadczeniu usług drogą elektroniczną (m.in. zagrożenia, reklamacje). Polityka i regulamin korzystają ze wspólnego `LegalDocumentPage`; z pkt 3 polityki usunięto podstawę art. 6 ust. 1 lit. b, bo dla danych z faktur wskazuje ją administrator
- Dokańczanie niepełnej paczki po zamknięciu karty: w formularzu wskazujesz pobrany ZIP, a KSeFast pobiera tylko brakujące faktury (filtry i lista są w `manifest.json`, bez NIP-u). Wcześniej ponowne pobranie miesiąca stawało na tych samych 64 fakturach
- Ostrzeżenie o limicie 64 faktur na godzinę na początku pobierania oraz przed utratą listy brakujących (zamknięcie karty, „Pobierz kolejny miesiąc”); nieudane dociąganie nie gubi już listy
- Menu na telefonie i tablecie, pozycje „Poradniki” i „Kontakt” w nagłówku, „Kontakt” w stopce; odwołania w poradnikach są linkami (także w statycznym HTML)
- Testy e2e (Playwright, `npm run test:e2e` w `frontend/`): pobranie faktur kosztowych od poradnika do paczki ZIP i poprawienie odrzuconego tokena (na zaślepce KSeF) oraz formularz kontaktowy przez prawdziwe proxy (na zaślepce contact-service). Osobno `npm run test:e2e:local`: formularz na lokalnym środowisku z prawdziwym contact-service i contact-admin, uruchamiany ręcznie. W CI przed zbudowaniem obrazów, więc błąd blokuje wydanie
- Dependabot dla Dockera, npm i GitHub Actions
- Anonimowe liczniki lejka na serwerze (`server/metrics.ts`): `ksefast_requests_total{step,status}` dla kroków `auth_challenge` → `auth_token` → `auth_redeem` → `invoice_query` (pierwsza strona) → `invoice_download` oraz `contact_message`, wystawione na `GET /metrics` (tylko wewnątrz klastra – nginx proxuje wyłącznie `/api/`). Bez IP, NIP-u, tokena i identyfikatora sesji, więc bez zgody. Chart: `api.serviceMonitor.enabled` (ServiceMonitor dla kube-prometheus-stack). Polityka prywatności (pkt 6) opisuje liczniki
- Statyczny HTML strony głównej: build wstawia do `#root` w `index.html` H1, lead, kroki „Jak to działa”, FAQ z JSON-LD `FAQPage` i linki do poradników (teksty wspólne z Reactem w `frontend/src/content/home.ts`). Wcześniej `https://ksefast.pl/` miał pusty `#root`, więc Bing i crawlery AI widziały tylko title i meta. `/polityka-prywatnosci` dostaje własną pustą powłokę z poprawnym canonical
- Nowy title i meta description strony głównej pod frazy „pobierz faktury z KSeF” / „faktury KSeF do pobrania”
- `zestawienie.csv` w każdej paczce ZIP: lista faktur dla polskiego Excela (UTF-8 z BOM, `;`, przecinek dziesiętny) – rodzaj (przy zakupach + sprzedaży), numer faktury i KSeF, typ, daty, sprzedawca, nabywca, netto/VAT/brutto, waluta, ścieżka pliku w paczce. Faktury niepobrane przez limit KSeF też są w zestawieniu („NIE POBRANO”). Tekst od kontrahentów zabezpieczony przed wstrzyknięciem formuł (`=`, `+`, `-`, `@`). Poradnik `/zestawienie-faktur-ksef-excel`, wzmianka w FAQ i na ekranie sukcesu
- Konwerter XML → PDF (`/konwerter-xml-pdf-ksef`, link w nagłówku): upuszczasz jeden lub wiele plików XML faktur (do 200, po 5 MB), PDF powstaje w przeglądarce oficjalnym generatorem MF, bez tokena i bez wysyłania plików; kilka plików trafia do jednego ZIP. Numer KSeF i kod QR (hash z oryginalnych bajtów pliku) tylko, gdy numer KSeF jest w nazwie pliku – plik bez numeru może być szkicem spoza KSeF. Generator ładowany dynamicznie (wspólny chunk z pobieraniem)
- Poradnik `/jak-wydrukowac-fakture-ksef`; poradniki o PDF i XML odsyłają do konwertera
- 9 poradników SEO (`frontend/src/content/guides.ts`), m.in. `/jak-wygenerowac-token-ksef`, `/jak-pobrac-faktury-z-ksef`, `/faktury-ksef-do-pdf`, `/limit-pobierania-faktur-ksef`. Build zapisuje każdy jako statyczny `<slug>.html` z własnym title, description, canonical, Open Graph i treścią artykułu (wyszukiwarki widzą treść bez JS); nginx serwuje je przez `try_files $uri.html`. `sitemap.xml` generowana przy buildzie z listy poradników. Linki do poradników w stopce
- Link "Nie masz tokena? Instrukcja krok po kroku" przy polu tokena prowadzi do własnego poradnika zamiast ogólnej strony MF
- Przycisk "Poleć znajomemu lub księgowej" na ekranie sukcesu (systemowe udostępnianie albo kopiowanie linku)
- Open Graph i JSON-LD `WebApplication` na stronie głównej, opis meta z polskimi znakami, ciemne tło przed załadowaniem Reacta
- Generator PDF MF i JSZip ładują się dopiero przy pierwszej interakcji z formularzem (dynamiczny import): JS strony startowej spadł z ~1,1 MB do ~160 kB gzip
- Opcja "Zakupy + sprzedaż": faktury zakupu i sprzedaży z wybranego miesiąca w jednej paczce ZIP (XML lub PDF), w folderach `zakupy/` i `sprzedaz/` (folder także w `manifest.json`). Jedno logowanie do KSeF, dwa wyszukiwania; samofaktury występujące w obu rolach trafiają do paczki raz. Dostępna też w "Opcjach zaawansowanych" jako "Podmiot 1 + 2"
- Pobieranie w aplikacji webowej przestrzega limitów KSeF (16 faktur/min, 64/h): pauza ~4,5 s między fakturami, ponawianie po `429` zgodnie z `Retry-After` (proxy przekazuje teraz ten nagłówek) i po błędach 5xx. Podczas pauzy widać odliczanie "Limit KSeF – wznowienie za 0:45". Logika limitów jest wspólna z CLI (`frontend/src/lib/ksefRateLimit.ts`)
- Pobrane faktury nigdy nie przepadają: po wyczerpaniu limitu godzinowego, zerwaniu połączenia albo zatrzymaniu pobierania powstaje paczka częściowa z plikiem `BRAKUJACE.txt` (numery KSeF brakujących faktur), a przycisk "Dociągnij brakujące" pobiera resztę, gdy KSeF znów pozwoli. Pojedyncza faktura niedostępna w KSeF (np. jeszcze przetwarzana) nie przerywa całej paczki
- Przycisk "Zatrzymaj i zapisz pobrane" w trakcie pobierania i ostrzeżenie przed zamknięciem karty
- Polityka prywatności (`/polityka-prywatnosci`, link w stopce, przy formularzu kontaktowym i w sekcji "Prywatność"): administrator, co przechodzi przez serwer pośredniczący przy pobieraniu faktur, formularz kontaktowy, logi techniczne, prawa osób. Pod formularzem kontaktowym skrócona klauzula informacyjna (art. 13 RODO)
- Przebudowa strony "na WOW": przyklejony nagłówek ze wskaźnikiem przewijania, hero z animacją faktur lecących do paczki ZIP, tło z poświatami, sekcje "Jak to działa", "Prywatność" (animowana droga tokena), "Porównanie" (wyścig czasu vs portal MF), FAQ jako akordeon i kontakt. Bez nowych zależności, z obsługą `prefers-reduced-motion`
- Formularz pobierania w trzech krokach logicznych: token (z przyciskiem "Wklej" i podglądem), NIP (auto-formatowanie wklejki, ostrzeżenie o błędnej sumie kontrolnej), wybór miesiąca kafelkami oraz rodzaju faktur i formatu kartami; opcje techniczne (rodzaj identyfikatora, typ daty, rola) schowane w "Opcjach zaawansowanych"
- Widok postępu pobierania (pierścień, etapy i liczniki na żywo) oraz ekran sukcesu z konfetti i przyciskiem "Pobierz kolejny miesiąc"
- Animowane logo KSeFast w SVG (`frontend/src/images/logo/`): animacja wejścia (pierścień się rozkręca i hamuje, trzy paski dolatują z lewej i zatrzymują się przy logo, litery wjeżdżają po kolei, na końcu połysk), loader (pierścień robi półobrót, pauza, drugi półobrót, pauza – paski w tym samym rytmie) oraz wersja statyczna; każda w wariancie na jasne i ciemne tło, plus `preview.html` do podglądu. Animacje wyłączają się przy `prefers-reduced-motion`. Użyte w nagłówku (animacja wejścia, raz po załadowaniu), stopce (statyczne) i w widoku pobierania (loader); nowy `favicon.svg` (pierścień z literą K na ciemnym tle)
- Data nadania numeru KSeF w nagłówku PDF faktury (jak w portalu MF)
- Lokalne CLI (`pnpm cli download`) do pobierania faktur z KSeF do wskazanego folderu – bez przeglądarki i proxy, z pomijaniem faktur już pobranych, pauzami i ponawianiem przy limitach KSeF (16 pobrań/min, 64/h) oraz zapisem PDF (oficjalny generator MF) i XML
- Licencja MIT (`LICENSE`) dla projektu
- `CONTRIBUTING.md` – wytyczne dla kontrybutorów po polsku
- `SECURITY.md` – polityka bezpieczeństwa i zgłaszania luk po polsku
- Szablony zgłoszeń GitHub Issues po polsku (błędy, propozycje funkcji)
- W chartcie Helm backendu dodano obsługę zmiennych środowiskowych przez `valueFrom.secretKeyRef` (bez wpisywania kluczy jawnie w values)

### Naprawiono

- Domyślnie zaznaczone są faktury zakupu (wcześniej sprzedaży). Rodzaj faktur i miesiąc widać przed pobraniem, na ekranie sukcesu, w komunikacie o braku faktur i w nazwie pliku (np. `ksefast-zakupy-2026-11-pdf.zip` zamiast daty pobrania)
- Błąd logowania do KSeF zaczyna się po polsku („Logowanie do KSeF nie powiodło się”)
- Link „Nie masz tokena?” zostaje widoczny, gdy pole tokena pokazuje błąd
- Wejście z poradnika na `/#pobierz` albo `/#kontakt` przewija do tej sekcji (wcześniej strona zostawała na górze)
- Nagłówek strony głównej nie obiecuje już pobrania „w 30 sekund” (limity KSeF)
- Obraz frontendu: `nginx:1.30-alpine` przypięty digestem zamiast niewspieranego 1.27
- Formularz kontaktowy: wiadomości nie docierały, bo proxy wysyłało do `POST /contact` pola innego endpointu (400). Teraz wysyła `name`, `email`, `message`, `source: "ksefast"`; odpowiedź inna niż 201 (w tym 202 „wiadomość odrzucona”) nie jest już pokazywana jako sukces; `CONTACT_SERVICE_URL` nie ma domyślnej wartości
- Linki do repozytorium (nagłówek, stopka, sekcja prywatności, README, CONTRIBUTING) wskazywały na nieistniejącą organizację `codelitehouse` zamiast `codelite-house`
- Typ `InvoiceMetadata.buyer` odpowiada API KSeF v2 (`identifier: { type, value }` zamiast `nip`); mock CLI poprawiony
- Formularz kontaktowy: błąd "Contact form is temporarily unavailable" – wbudowany `fetch` w Node po cichu ignoruje własny nagłówek `Host`, więc Zitadel (wywoływany po wewnętrznym adresie klastra) nie rozpoznawał instancji i odpowiadał 404 "Instance not found". Serwer podaje teraz zewnętrzną domenę nagłówkami `x-zitadel-instance-host` i `x-forwarded-host`, które `fetch` przepuszcza; dodano test regresji

### Bezpieczeństwo

- Zepsuty JSON i body ponad 100 kB w `POST /api/*` dostają krótki JSON (400/413) zamiast HTML-a ze stack trace'em; obraz backendu ma `NODE_ENV=production`
- Odpowiedź formularza kontaktowego zawiera tylko `id` wiadomości – wewnętrzne pola contact-service (`publicToken`, `siteId`…) nie trafiają do przeglądarki
- CLI: usunięto nieudokumentowane `--base-url`. Adres KSeF (i certyfikat do szyfrowania tokena) pochodzi wyłącznie z `--env prod|demo`
- `zestawienie.csv`: neutralizacja formuł w każdej kolumnie (także „Plik w paczce” i po wiodących spacjach), cytowanie przecinków; ujemne kwoty zostają liczbami
- Konwerter XML → PDF: nazwy plików w ZIP-ie bez `\`, `/` i wiodących kropek
- `concurrently` 9.2.5 (shell-quote) i `vite` 6.4.6 (tylko dev)
- Nagłówki bezpieczeństwa na stronie i API (`frontend/nginx-security-headers.conf`, dołączany w każdym bloku `location`): CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. Strony, na której wkleja się token KSeF, nie da się osadzić w obcej ramce, a skrypt spoza domeny się nie uruchomi. Serwer nie wysyła już `x-powered-by`

### Zmieniono

- Opisy prywatności w README, `SECURITY.md`, sekcji "Prywatność" i FAQ zgodne z tym, co robi kod: szyfrowany jest długoterminowy token KSeF, a tymczasowy token sesji oraz faktury przechodzą przez serwer pośredniczący w tranzycie (TLS), bez zapisu. Usunięto zdania "faktura nigdy nie dotyka zewnętrznego serwera", "serwer widzi tylko zaszyfrowany blob" i "serwer nie loguje". Wskazano operatora wersji hostowanej i opcje bez pośrednika (własny `docker compose up`, CLI)
- Proxy nie przekazuje przeglądarce `refreshToken` z `/auth/token/redeem` (aplikacja go nie używa)
- Pobranie faktury idzie przez `POST /api/invoices/download` z numerem KSeF w treści – numer (zawiera NIP sprzedawcy) nie trafia już do logów dostępowych nginx/ingress. Stara trasa `GET ?ksefNumber=` została usunięta
- Log dostępowy nginx zgodny z polityką prywatności (pkt 5): IP, czas, metoda, ścieżka bez parametrów, status, przeglądarka (wcześniej pełny `$request` z query stringiem)
- Nieznany adres zwraca 404 ze stroną „Nie ma takiej strony” (wcześniej stronę główną ze statusem 200); `/poradnik/` przekierowuje na `/poradnik`
- Teksty „serwer niczego nie zapisuje/przechowuje” zastąpione dokładnym „nie zapisuje faktur ani tokena”; sekcja Prywatność wymienia logi (7 dni) i formularz kontaktowy. Polityka pkt 3: token odświeżania serwer odrzuca (wcześniej „zostaje na serwerze”)
- Dostępność: przycisk „Zatrzymaj animacje” w nagłówku (WCAG 2.2.2, na telefonie w menu); odliczanie limitu KSeF i licznik faktur poza regionem `role="status"` (czytnik nie ogłasza ich co sekundę); widoczny fokus i napis „zmienione” w „Opcjach zaawansowanych”; konwerter ogłasza wynik partii i informuje o plikach ponad limit 200; polska lokalizacja MUI („Zamknij”); w statycznym HTML cel linku `#pobierz` i `<noscript>`
- Formularz: błąd logowania znika przy poprawce pola, a ✓ nie są pokazywane po odrzuceniu przez KSeF; wzór tokena przy polu; pole tokena działa z menedżerem haseł; „Wklej” mówi, czemu się nie udało; pole NIP podpowiada biurom rachunkowym wpisanie NIP-u klienta; informacja o `zestawienie.csv` przed pobraniem i rada o zachowaniu tokena po pobraniu
- „Opcje zaawansowane”: opisy pól, „Miesiąc liczony według daty” z przykładem, rola tylko dla Podmiotu 3 i upoważnionego (sprzedaż/zakupy wybierają karty), „Identyfikator wewnętrzny” zamiast „InternalId”
- Konwerter: osobne komunikaty dla PDF-a, pliku spoza XML i obcego XML-a; jaśniejsza notka o braku kodu QR; wyłączony przycisk wygląda na wyłączony
- Formularz kontaktowy nie wysyła już `userAgent` przeglądarki
- FAQ przepisane na to, co aplikacja faktycznie robi: usunięto pytania o powiadomienia o nowych fakturach i wyszukiwanie faktury (tych funkcji nie ma), o "archiwizację" oraz zapewnienie "bezpieczniejsze niż w banku"; zdublowane pytania scalono, dodano "Skąd wziąć token KSeF?", poprawiono odpowiedź o limitach (zamiast nieaktualnego "maksymalnie 50 faktur"). Kafelek "Szybkie szukanie" zastąpiono "Cały miesiąc jednym kliknięciem"
- Usunięto z formularza przełącznik "Produkcja/Demo" – od 17.08 serwer ignoruje parametr `?environment=` i środowisko KSeF wybiera wyłącznie zmienną `KSEF_ENV` (staging = test, produkcja = prawdziwy KSeF), więc przełącznik nic nie robił i wprowadzał w błąd
- Wdrożenie: jeden chart Helm `ksefast` (komponenty `api` i `app`, jeden release w ArgoCD – tak jak jobsonar) zamiast dwóch osobnych chartów `ksefast-backend` i `ksefast-frontend`; CI publikuje jeden chart na wersję
- Obraz frontendu: adres API w nginx jest teraz szablonem (`BACKEND_HOST`, `BACKEND_PORT`, domyślnie `backend:3001` – `docker compose` działa bez zmian)
- Strona przestała używać ciężkiego `logo.png` (2,2 MB, szare tło) – w nagłówku, stopce i widoku pobierania jest wektorowe, animowane logo SVG (`BrandMark`)
- Komunikat po pobraniu nie znika już sam po 8 sekundach; zamyka go użytkownik (np. przyciskiem "Pobierz kolejny miesiąc")
- Treść FAQ przeniesiona do `src/content/faqItems.ts` (bez zmian w treści; dane strukturalne FAQPage zostają)
- Generator PDF zaktualizowany do wersji 1.1.46 Ministerstwa Finansów – wizualizacje faktur wyglądają tak samo jak PDF-y z portalu MF (m.in. kod waluty, formaty dat, tabela podsumowania stawek podatku, numeracja stron, poprawione zaokrąglanie kwot)
- Generator PDF nie jest już kopiowany do repozytorium (`frontend/vendor`) – to zależność przypięta do commita w oficjalnym repozytorium MF
- Logowanie tokenem i nazewnictwo plików faktur wydzielono do współdzielonych modułów (bez zmian w działaniu aplikacji webowej)
- `README.md` – przebudowany pod open source: badge licencja/release, diagram architektury, sekcje Contributing / Security / Licencja, instrukcja dev bez Dockera
- Atrybucja vendora `@akmf/ksef-fe-invoice-converter` w README – dodano nazwę pakietu npm i rok copyright
- Komunikat w panelu kontaktowym uproszczono do jasnego zaproszenia do wypelnienia formularza
- Komunikaty bledow formularza kontaktowego uproszczono i ukryto techniczne szczegoly konfiguracji backendu
- Przywrócono polskie znaki w komunikatach formularza kontaktowego (etykiety, przycisk, sukces i błędy)

### Usunięto

- `QUICK_START.md` – nieaktualny, opisywał architekturę Vercel Edge Functions
- `DEPLOY_VERCEL.md` – nieaktualny, opisywał deploy na Vercel

---

## [0.0.10] – 2026-03-28

### Dodano

- Informacja pod przełącznikiem PDF/XML wyjaśniająca, że KSeF nie dostarcza faktur w PDF i konwersja odbywa się lokalnie w przeglądarce
- Walidacja pola „Wartość kontekstu" z podpowiedzią dla każdego typu (NIP, NIP VAT UE, Peppol ID, Internal ID) – błąd widoczny przed wysłaniem formularza
- Rozwijany blok ze szczegółami odpowiedzi KSeF przy błędzie autoryzacji

### Zmieniono

- Sekcja „Jak to działa?" w panelu Q&A przepisana na 5 kroków opisujących rzeczywisty przepływ: lokalne szyfrowanie → proxy → XML z KSeF → generowanie PDF → ZIP lokalnie
- FAQ przepisane w formę pytań z odpowiedziami

### Naprawiono

- Przy zmianie typu kontekstu pole wartości jest czyszczone i resetuje stan walidacji

---

## [0.0.8] – 2026-03-27

### Dodano

- Ciemny motyw (dark theme) oparty na Material UI z kolorami nawiązującymi do KSeF
- Stopka z linkiem do GitHub i do biblioteki PDF

### Zmieniono

- Interfejs przepisany z HTML/CSS na Material UI (`TextField`, `Select`, `Button`, `ToggleButtonGroup`, `Alert`, `Paper` i inne)
- Panel Q&A zawsze widoczny (bez przycisku toggle)

---

## [0.0.6] – 2026-03-24

### Dodano

- Kody QR zgodne z oficjalnym formatem KSeF 2.0 (`qr.ksef.mf.gov.pl/invoice/{NIP}/{data}/{hash}`) generowane w PDF

### Zmieniono

- Biblioteka PDF przełączona na oficjalną `@akmf/ksef-fe-invoice-converter` z repozytorium Ministerstwa Finansów ([CIRFMF/ksef-pdf-generator](https://github.com/CIRFMF/ksef-pdf-generator)), vendorowana lokalnie

### Naprawiono

- Kody QR w formacie PDF były niezgodne z aktualną specyfikacją KSeF i nie były akceptowane przez czytniki

---

## [0.0.4] – 2026-03-22

### Dodano

- Serwer proxy Express (`server/server.ts`) jako bezstanowe pośrednictwo między przeglądarką a KSeF API – zastępuje zależność od Vercel CLI przy lokalnym uruchomieniu
- Architektura usług i hooków: `securityService`, `authService`, `invoicesService`, `useCertificates`, `useDownloadInvoices`
- Token KSeF wklejony ze spacją na początku/końcu jest automatycznie przycinany

### Zmieniono

- Pełna sekwencja pobierania faktur zarządzana przez TanStack Query (`useMutation`)
- Środowisko (demo/produkcja) przekazywane parametrycznie w każdym żądaniu – nie ma już hardcoded wartości `demo`

### Naprawiono

- Komunikat błędu gdy token KSeF „nie został znaleziony" zawiera podpowiedź o sprawdzeniu środowiska i aktywności tokena
- Adresy API KSeF zaktualizowane do v2 (`api.ksef.mf.gov.pl/v2`, `api-test.ksef.mf.gov.pl/v2`)

---

## [0.0.1] – 2026-03-19

### Dodano

- Pierwsze działające MVP: formularz pobierania faktur z KSeF
- Obsługa środowisk: demo i produkcja
- Formaty eksportu: XML i PDF
- Szyfrowanie tokena KSeF lokalnie w przeglądarce (RSA-OAEP przez jsrsasign)
- Budowanie archiwum ZIP lokalnie w przeglądarce (jszip)
- Generowanie PDF z XML faktury lokalnie w przeglądarce
- Uruchomienie przez Docker Compose: frontend (nginx) + backend Express jako proxy
- Limit 50 faktur na eksport
