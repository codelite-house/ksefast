import fs from "fs";
import path from "path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

import { faqItems } from "./src/content/faqItems";
import { formatGuideDate, guides, type Guide } from "./src/content/guides";
import {
  heroBadge,
  heroLead,
  heroTitle,
  heroTitleAccent,
  heroTrustPoints,
  howItWorksBenefits,
  howItWorksSteps,
  howItWorksTitle,
} from "./src/content/home";
import { isExternalLink, parseInlineLinks } from "./src/lib/inlineLinks";
import { PRIVACY_POLICY_PATH } from "./src/content/privacyPolicy";
import { TERMS_PATH } from "./src/content/terms";

const SITE_URL = "https://ksefast.pl";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const renderInline = (value: string) =>
  parseInlineLinks(value)
    .map(({ text, href }) =>
      href
        ? `<a href="${escapeHtml(href)}"${isExternalLink(href) ? ' target="_blank" rel="noopener"' : ""}>${escapeHtml(text)}</a>`
        : escapeHtml(text),
    )
    .join("");

const renderGuideBody = (guide: Guide) => {
  const list = (tag: "ol" | "ul", items: string[]) =>
    `<${tag}>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</${tag}>`;

  const sections = guide.sections
    .map(
      (section) =>
        `<section><h2>${escapeHtml(section.heading)}</h2>` +
        (section.paragraphs ?? []).map((paragraph) => `<p>${renderInline(paragraph)}</p>`).join("") +
        (section.steps ? list("ol", section.steps) : "") +
        (section.bullets ? list("ul", section.bullets) : "") +
        "</section>",
    )
    .join("");

  const related = guides
    .filter((other) => other.slug !== guide.slug)
    .map((other) => `<li><a href="/${other.slug}">${escapeHtml(other.linkLabel)}</a></li>`)
    .join("");

  return (
    `<main><p><a href="/">← Wróć do pobierania faktur</a></p>` +
    `<article><h1>${escapeHtml(guide.title)}</h1>` +
    `<p><small>Aktualizacja: <time datetime="${guide.updated}">${formatGuideDate(guide.updated)}</time></small></p>` +
    `<p>${escapeHtml(guide.lead)}</p>${sections}</article>` +
    `<p><a href="/#pobierz">Pobierz faktury z KSeF teraz – za darmo, bez rejestracji</a></p>` +
    `<nav aria-label="Inne poradniki"><h2>Inne poradniki</h2><ul>${related}</ul></nav></main>`
  );
};

/** JSON-LD poradnika (Article + okruszki). Trafia do <head>, więc React go nie podmienia. */
const guideJsonLd = (guide: Guide) => {
  const url = `${SITE_URL}/${guide.slug}`;
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.title,
      description: guide.description,
      inLanguage: "pl",
      url,
      mainEntityOfPage: url,
      dateModified: guide.updated,
      author: { "@type": "Organization", name: "KSeFast", url: `${SITE_URL}/` },
      publisher: { "@type": "Organization", name: "KSeFast", url: `${SITE_URL}/` },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Pobieranie faktur z KSeF", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: guide.linkLabel, item: url },
      ],
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
};

/**
 * Statyczna wersja strony głównej (te same teksty co HeroCopy, HowItWorks i FaqSection).
 * Bez niej https://ksefast.pl/ to pusty #root – Bing i crawlery AI nie wykonują JS.
 * JSON-LD FAQPage siedzi w #root, więc React go podmienia na swój (bez duplikatu).
 */
const renderHomeBody = () => {
  const lead = heroLead.map(({ text, bold }) => (bold ? `<b>${escapeHtml(text)}</b>` : escapeHtml(text))).join("");
  const trust = heroTrustPoints.map((point) => `<li>${escapeHtml(point)}</li>`).join("");
  const steps = howItWorksSteps
    .map(({ title, text }) => `<li><h3>${escapeHtml(title)}</h3><p>${escapeHtml(text)}</p></li>`)
    .join("");
  const benefits = howItWorksBenefits
    .map(({ title, text }) => `<li><b>${escapeHtml(title)}</b> – ${escapeHtml(text)}</li>`)
    .join("");
  const faq = faqItems.map(({ q, a }) => `<h3>${escapeHtml(q)}</h3><p>${escapeHtml(a)}</p>`).join("");
  const guideLinks = guides
    .map((guide) => `<li><a href="/${guide.slug}">${escapeHtml(guide.linkLabel)}</a></li>`)
    .join("");
  const faqJsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  }).replace(/</g, "\\u003c");

  return (
    `<main>` +
    `<p>${escapeHtml(heroBadge)}</p>` +
    `<h1>${escapeHtml(heroTitle)} ${escapeHtml(heroTitleAccent)}</h1>` +
    `<p>${lead}</p><ul>${trust}</ul>` +
    `<p><a href="#pobierz">Pobierz faktury z KSeF – za darmo, bez rejestracji</a></p>` +
    // Cel linku wyżej. Formularz to React: bez JavaScriptu zostaje tylko wyjaśnienie.
    `<section id="pobierz"><h2>Pobierz faktury</h2>` +
    `<p>Formularz pobierania działa w przeglądarce z włączonym JavaScriptem: token jest szyfrowany, ` +
    `a paczka ZIP tworzona na Twoim komputerze. Jeśli go nie widzisz, włącz JavaScript i odśwież stronę.</p></section>` +
    `<section id="jak-to-dziala"><h2>${escapeHtml(`${howItWorksTitle.lead} ${howItWorksTitle.accent} ${howItWorksTitle.tail}`)}</h2>` +
    `<ol>${steps}</ol><ul>${benefits}</ul></section>` +
    `<section id="faq"><h2>Najczęstsze pytania</h2>${faq}</section>` +
    `<nav aria-label="Poradniki"><h2>Poradniki KSeF</h2><ul>${guideLinks}</ul></nav>` +
    `<p><a href="${PRIVACY_POLICY_PATH}">Polityka prywatności</a> · <a href="${TERMS_PATH}">Regulamin</a></p>` +
    `<script type="application/ld+json">${faqJsonLd}</script>` +
    `</main>`
  );
};

const renderNotFoundBody = () =>
  `<main><h1>Nie ma takiej strony</h1>` +
  `<p>Adres jest błędny albo strona została przeniesiona.</p>` +
  `<p><a href="/">Przejdź do pobierania faktur z KSeF</a></p></main>`;

/**
 * Przy buildzie zapisuje <slug>.html dla każdego poradnika (oraz statyczną stronę główną): własny title, description, canonical,
 * Open Graph i treść artykułu w #root (React ją potem zastępuje). Dzięki temu wyszukiwarki
 * i podglądy linków widzą treść bez uruchamiania JS. nginx serwuje je przez try_files $uri.html.
 */
const guidePages = (): Plugin => ({
  name: "ksefast-guide-pages",
  apply: "build",
  // writeBundle, nie generateBundle: index.html z wstrzykniętymi assetami powstaje dopiero w hooku
  // generateBundle wbudowanego pluginu HTML, który działa po pluginach użytkownika.
  writeBundle(options) {
    const outDir = options.dir ?? path.resolve(__dirname, "dist");
    const template = fs.readFileSync(path.join(outDir, "index.html"), "utf8");

    for (const guide of guides) {
      const url = `${SITE_URL}/${guide.slug}`;
      const title = escapeHtml(guide.metaTitle);
      const description = escapeHtml(guide.description);
      const html = template
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
        .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${description}$2`)
        .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`)
        .replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${title}$2`)
        .replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${description}$2`)
        .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`)
        .replace(/(<meta property="og:type" content=")[^"]*(")/, `$1article$2`)
        .replace("</head>", `  ${guideJsonLd(guide)}\n  </head>`)
        .replace('<div id="root"></div>', `<div id="root">${renderGuideBody(guide)}</div>`);

      fs.writeFileSync(path.join(outDir, `${guide.slug}.html`), html);
    }

    // Polityka prywatności i regulamin dostają pustą powłokę SPA (nginx: try_files $uri.html), żeby nie
    // serwować pod ich adresem statycznej treści strony głównej. Canonical wskazuje na właściwy adres.
    for (const legalPath of [PRIVACY_POLICY_PATH, TERMS_PATH]) {
      const legalUrl = `${SITE_URL}${legalPath}`;
      fs.writeFileSync(
        path.join(outDir, `${legalPath.slice(1)}.html`),
        template
          .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${legalUrl}$2`)
          .replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${legalUrl}$2`),
      );
    }

    // Strona błędu 404 (nginx: error_page 404). Bez indeksowania i bez canonical do strony głównej.
    fs.writeFileSync(
      path.join(outDir, "404.html"),
      template
        .replace(/<title>[\s\S]*?<\/title>/, "<title>Nie ma takiej strony | KSeFast</title>")
        .replace(/(<meta name="robots" content=")[^"]*(")/, "$1noindex$2")
        .replace(/\s*<link rel="canonical" href="[^"]*" \/>/, "")
        .replace(/\s*<meta property="og:url" content="[^"]*" \/>/, "")
        .replace('<div id="root"></div>', `<div id="root">${renderNotFoundBody()}</div>`),
    );

    // Strona główna na końcu – poradniki i polityka biorą szablon z pustym #root.
    fs.writeFileSync(
      path.join(outDir, "index.html"),
      template.replace('<div id="root"></div>', `<div id="root">${renderHomeBody()}</div>`),
    );

    // Sitemapa z listy poradników – nowy poradnik trafia do niej automatycznie.
    const newestGuide = guides.map((guide) => guide.updated).sort().at(-1);
    const urls: { loc: string; changefreq: string; priority: string; lastmod?: string }[] = [
      { loc: `${SITE_URL}/`, changefreq: "weekly", priority: "1.0", lastmod: newestGuide },
      ...guides.map((guide) => ({
        loc: `${SITE_URL}/${guide.slug}`,
        changefreq: "monthly",
        priority: "0.8",
        lastmod: guide.updated,
      })),
      { loc: `${SITE_URL}${PRIVACY_POLICY_PATH}`, changefreq: "yearly", priority: "0.3" },
      { loc: `${SITE_URL}${TERMS_PATH}`, changefreq: "yearly", priority: "0.3" },
    ];
    const sitemap =
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls
        .map(
          ({ loc, changefreq, priority, lastmod }) =>
            `  <url>\n    <loc>${loc}</loc>\n${lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ""}    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
        )
        .join("\n") +
      "\n</urlset>\n";
    fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap);
  },
});

// pnpm (dev) trzyma paczkę w frontend/node_modules, a `npm ci --workspace` (build w Dockerze)
// hoistuje ją do node_modules w korzeniu repo — alias musi trafić w oba układy.
const invoiceConverterDir =
  [
    path.resolve(__dirname, "node_modules/@akmf/ksef-fe-invoice-converter"),
    path.resolve(__dirname, "../node_modules/@akmf/ksef-fe-invoice-converter"),
  ].find((dir) => fs.existsSync(dir)) ??
  path.resolve(__dirname, "node_modules/@akmf/ksef-fe-invoice-converter");

export default defineConfig({
  plugins: [react(), guidePages()],
  resolve: {
    alias: {
      // Generator MF nie ma zbudowanej paczki w npm – używamy jego źródeł (src/) z node_modules.
      "@akmf/ksef-fe-invoice-converter": path.join(invoiceConverterDir, "src/index.ts"),
      // Generator importuje własne moduły przez ten alias (jak w jego vite.config.ts).
      "@shared": path.join(invoiceConverterDir, "src/shared"),
    },
  },
  server: {
    port: 5173,
  },
  preview: {
    // Tylko dla testów e2e; na produkcji /api proxuje nginx.
    proxy: process.env.KSEFAST_API_URL ? { "/api": process.env.KSEFAST_API_URL } : undefined,
  },
});
