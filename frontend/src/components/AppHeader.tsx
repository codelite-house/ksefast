import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";

import { CONVERTER_PATH } from "../content/guides";
import { setMotionPaused, useMotionPaused } from "../hooks/useMotionPaused";
import { useScrollProgress } from "../hooks/useScrollProgress";
import { brand } from "../theme";
import BrandMark from "./ui/BrandMark";
import { GithubIcon, MenuIcon, PauseIcon, PlayIcon } from "./ui/icons";

const NAV_LINKS = [
  { href: "/#jak-to-dziala", label: "Jak to działa" },
  { href: "/#prywatnosc", label: "Prywatność" },
  { href: "/#porownanie", label: "Porównanie" },
  { href: "/#faq", label: "FAQ" },
  { href: CONVERTER_PATH, label: "Konwerter XML → PDF" },
  { href: "#poradniki", label: "Poradniki" },
  { href: "/#kontakt", label: "Kontakt" },
] as const;

const AppHeader = () => {
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const progressRef = useScrollProgress<HTMLDivElement>();
  const motionPaused = useMotionPaused();

  return (
    <Box
      component="header"
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        backdropFilter: "blur(16px) saturate(140%)",
        WebkitBackdropFilter: "blur(16px) saturate(140%)",
        backgroundColor: "rgba(5, 11, 22, 0.66)",
        borderBottom: "1px solid",
        borderColor: brand.line,
      }}
    >
      <Box
        sx={{
          maxWidth: 1240,
          mx: "auto",
          px: { xs: 2, sm: 3 },
          height: 64,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Link
          href="/#top"
          underline="none"
          aria-label="KSeFast – początek strony"
          sx={{ display: "flex", minWidth: 0, "& img": { height: { xs: 44, sm: 56 } } }}
        >
          <BrandMark size={56} />
        </Link>

        <Box
          component="nav"
          aria-label="Sekcje strony"
          sx={{ display: { xs: "none", lg: "flex" }, gap: 0.5 }}
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              underline="none"
              sx={{
                px: 1.5,
                py: 0.75,
                borderRadius: "10px",
                fontSize: "0.92rem",
                fontWeight: 600,
                color: "text.secondary",
                transition: "color .2s, background-color .2s",
                "&:hover": { color: "text.primary", bgcolor: "rgba(148,163,184,.1)" },
              }}
            >
              {link.label}
            </Link>
          ))}
        </Box>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <IconButton
            onClick={() => setMotionPaused(!motionPaused)}
            aria-pressed={motionPaused}
            aria-label="Zatrzymaj animacje"
            title={motionPaused ? "Wznów animacje" : "Zatrzymaj animacje"}
            // Na najwęższych ekranach przycisk jest w menu – inaczej nagłówek się nie mieści.
            sx={{ display: { xs: "none", sm: "inline-flex" }, color: "text.secondary", "&:hover": { color: "text.primary" } }}
          >
            {motionPaused ? <PlayIcon /> : <PauseIcon />}
          </IconButton>
          <IconButton
            component="a"
            href="https://github.com/codelite-house/ksefast"
            target="_blank"
            rel="noreferrer"
            aria-label="Kod źródłowy na GitHubie"
            sx={{ display: { xs: "none", sm: "inline-flex" }, color: "text.secondary", "&:hover": { color: "text.primary" } }}
          >
            <GithubIcon />
          </IconButton>
          <Button
            href="/#pobierz"
            variant="contained"
            color="secondary"
            size="small"
            sx={{
              px: 2,
              whiteSpace: "nowrap",
              borderRadius: 999,
              color: "#04210f",
              background: brand.gradientCta,
              boxShadow: "0 8px 24px -10px rgba(34,197,94,.7)",
            }}
          >
            Pobierz faktury
          </Button>
          <IconButton
            onClick={(event) => setMenuAnchor(event.currentTarget)}
            aria-label="Menu"
            aria-haspopup="menu"
            aria-expanded={!!menuAnchor}
            edge="end"
            sx={{ display: { lg: "none" } }}
          >
            <MenuIcon />
          </IconButton>
          <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}
            disableScrollLock
            slotProps={{ paper: { sx: { backgroundColor: "#0b1526" } } }}
          >
            {NAV_LINKS.map((link) => (
              <MenuItem key={link.href} component="a" href={link.href} onClick={() => setMenuAnchor(null)}>
                {link.label}
              </MenuItem>
            ))}
            <MenuItem
              onClick={() => {
                setMotionPaused(!motionPaused);
                setMenuAnchor(null);
              }}
              sx={{ display: { sm: "none" } }}
            >
              {motionPaused ? "Wznów animacje" : "Zatrzymaj animacje"}
            </MenuItem>
          </Menu>
        </Box>
      </Box>

      <Box
        ref={progressRef}
        aria-hidden="true"
        sx={{
          position: "absolute",
          left: 0,
          bottom: -1,
          height: 2,
          width: "100%",
          transformOrigin: "left",
          transform: "scaleX(0)",
          background: `linear-gradient(90deg, ${brand.sky}, ${brand.green}, ${brand.amber})`,
        }}
      />
    </Box>
  );
};

export default AppHeader;
