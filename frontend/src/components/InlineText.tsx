import Link from "@mui/material/Link";

import { isExternalLink, parseInlineLinks } from "../lib/inlineLinks";

/** Tekst poradnika z linkami w zapisie `[tekst](adres)`. */
const InlineText = ({ children }: { children: string }) => (
  <>
    {parseInlineLinks(children).map(({ text, href }, index) =>
      href ? (
        <Link
          key={index}
          href={href}
          {...(isExternalLink(href) && { target: "_blank", rel: "noopener" })}
        >
          {text}
        </Link>
      ) : (
        text
      ),
    )}
  </>
);

export default InlineText;
