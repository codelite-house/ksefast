export interface InlinePart {
  text: string;
  href?: string;
}

/** Dzieli tekst z linkami w zapisie `[tekst](adres)` na fragmenty. Dozwolone adresy: `/…` i `https://…`. */
export const parseInlineLinks = (value: string): InlinePart[] => {
  const pattern = /\[([^\]]+)\]\(((?:\/|https:\/\/)[^)\s]*)\)/g;
  const parts: InlinePart[] = [];
  let last = 0;
  for (let match = pattern.exec(value); match; match = pattern.exec(value)) {
    if (match.index > last) parts.push({ text: value.slice(last, match.index) });
    parts.push({ text: match[1], href: match[2] });
    last = match.index + match[0].length;
  }
  if (last < value.length) parts.push({ text: value.slice(last) });
  return parts;
};

export const isExternalLink = (href: string): boolean => href.startsWith("https://");
