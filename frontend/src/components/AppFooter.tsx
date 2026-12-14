import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";

import { guides } from "../content/guides";
import { OPERATOR, PRIVACY_POLICY_PATH } from "../content/privacyPolicy";
import { TERMS_PATH } from "../content/terms";
import { brand } from "../theme";
import BrandMark from "./ui/BrandMark";

const AppFooter = () => (
  <Box
    component="footer"
    sx={{
      mt: { xs: 4, md: 8 },
      py: 5,
      borderTop: "1px solid",
      borderColor: brand.line,
      display: "flex",
      flexDirection: { xs: "column", md: "row" },
      alignItems: { xs: "flex-start", md: "center" },
      justifyContent: "space-between",
      gap: 3,
    }}
  >
    <Box>
      <BrandMark size={52} variant="static" />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, maxWidth: 520, lineHeight: 1.6 }}>
        KSeFast to niezależny projekt open source – nie jest produktem Ministerstwa Finansów. Stworzony przez{" "}
        <Link href="https://github.com/codelite-house" target="_blank" rel="noreferrer">
          codelite-house
        </Link>
        . Operator ksefast.pl: {OPERATOR.name}, NIP {OPERATOR.nip}.
      </Typography>
    </Box>
    <Box component="nav" id="poradniki" aria-label="Poradniki" sx={{ scrollMarginTop: "88px" }}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        Poradniki
      </Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.75, p: 0, listStyle: "none", display: "grid", gap: 0.5 }}>
        {guides.map((guide) => (
          <li key={guide.slug}>
            <Link href={`/${guide.slug}`} variant="body2" color="text.secondary">
              {guide.linkLabel}
            </Link>
          </li>
        ))}
      </Box>
    </Box>
    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.8 }}>
      <Link href="/#kontakt">Kontakt</Link> · <Link href={PRIVACY_POLICY_PATH}>Polityka prywatności</Link> ·{" "}
      <Link href={TERMS_PATH}>Regulamin</Link> ·{" "}
      <Link href="https://github.com/codelite-house/ksefast" target="_blank" rel="noreferrer">
        GitHub
      </Link>{" "}
      · Generowanie PDF:{" "}
      <Link href="https://github.com/CIRFMF/ksef-pdf-generator" target="_blank" rel="noreferrer">
        CIRFMF/ksef-pdf-generator
      </Link>
    </Typography>
  </Box>
);

export default AppFooter;
