import { useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

import type { ConvertedPdf } from "../lib/xmlToPdf";
import { brand } from "../theme";
import GlowCard from "./ui/GlowCard";
import { AlertIcon, CheckIcon, DownloadIcon, FileTextIcon, RefreshIcon } from "./ui/icons";

const MAX_FILES = 200;

type Item =
  | { id: number; name: string; status: "pending" }
  | { id: number; name: string; status: "done"; pdf: ConvertedPdf }
  | { id: number; name: string; status: "error"; error: string };

const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/** Konwerter XML → PDF: pliki nie opuszczają przeglądarki, generator MF ładuje się przy pierwszym użyciu. */
const XmlToPdfConverter = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const nextId = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [skipped, setSkipped] = useState(0);

  const update = (id: number, next: Item) =>
    setItems((current) => current.map((item) => (item.id === id ? next : item)));

  const handleFiles = async (fileList: FileList | null) => {
    const all = Array.from(fileList ?? []);
    const files = all.slice(0, MAX_FILES);
    setSkipped(all.length - files.length);
    if (files.length === 0) return;

    const queued = files.map((file) => ({ id: nextId.current++, file }));
    setItems((current) => [
      ...current,
      ...queued.map(({ id, file }) => ({ id, name: file.name, status: "pending" as const })),
    ]);

    let converter: typeof import("../lib/xmlToPdf");
    try {
      converter = await import("../lib/xmlToPdf");
    } catch {
      for (const { id, file } of queued) {
        update(id, { id, name: file.name, status: "error", error: "Nie udało się załadować konwertera. Odśwież stronę." });
      }
      return;
    }

    for (const { id, file } of queued) {
      try {
        const pdf = await converter.convertXmlToPdf(file);
        update(id, { id, name: file.name, status: "done", pdf });
      } catch (error) {
        update(id, {
          id,
          name: file.name,
          status: "error",
          error: error instanceof Error ? error.message : "Nie udało się przekonwertować pliku.",
        });
      }
    }
  };

  const done = items.filter((item): item is Extract<Item, { status: "done" }> => item.status === "done");
  const pending = items.some((item) => item.status === "pending");
  const failed = items.filter((item) => item.status === "error").length;
  // Jedno ogłoszenie dla czytnika ekranu po zakończeniu partii, a nie po każdym pliku.
  const summary =
    items.length === 0 || pending
      ? ""
      : `Gotowe: ${done.length} z ${items.length} plików przekonwertowano na PDF${failed ? `, ${failed} z błędem` : ""}.`;

  const handleDownload = async () => {
    if (done.length === 1) {
      saveBlob(done[0].pdf.blob, done[0].pdf.fileName);
      return;
    }
    setZipping(true);
    try {
      const { zipPdfs } = await import("../lib/xmlToPdf");
      saveBlob(await zipPdfs(done.map((item) => item.pdf)), "faktury-pdf.zip");
    } finally {
      setZipping(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragging(false);
    void handleFiles(event.dataTransfer.files);
  };

  return (
    <GlowCard sx={{ p: { xs: 2.5, sm: 3.5 } }}>
      <Box
        component="label"
        onDragOver={(event: DragEvent<HTMLElement>) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        tabIndex={0}
        role="button"
        aria-label="Wybierz pliki XML faktur do konwersji na PDF"
        onKeyDown={(event: KeyboardEvent<HTMLElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        sx={{
          display: "grid",
          placeItems: "center",
          gap: 1,
          textAlign: "center",
          px: 2,
          py: { xs: 4, sm: 5 },
          borderRadius: "16px",
          border: "2px dashed",
          borderColor: dragging ? brand.green : brand.lineStrong,
          bgcolor: dragging ? "rgba(34,197,94,.08)" : "rgba(56,189,248,.04)",
          cursor: "pointer",
          transition: "border-color .2s, background-color .2s",
          "&:hover": { borderColor: brand.green },
          "&:focus-visible": { outline: `2px solid ${brand.sky}`, outlineOffset: 2 },
        }}
      >
        <FileTextIcon sx={{ fontSize: 40, color: brand.sky }} />
        <Typography sx={{ fontWeight: 800, fontSize: "1.15rem" }}>Upuść pliki XML faktur albo kliknij, żeby wybrać</Typography>
        <Typography variant="body2" color="text.secondary">
          Jeden albo wiele plików naraz. Pliki nie opuszczają Twojego komputera.
        </Typography>
        <input
          ref={inputRef}
          type="file"
          accept=".xml,text/xml,application/xml"
          multiple
          hidden
          onChange={(event) => {
            void handleFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </Box>

      <Box role="status" sx={{ mt: summary || skipped ? 2 : 0 }}>
        {skipped > 0 && (
          <Typography variant="body2" sx={{ color: brand.amber, fontWeight: 600 }}>
            Naraz można dodać {MAX_FILES} plików – pominięto {skipped}. Dodaj je w kolejnej partii.
          </Typography>
        )}
        {summary && (
          <Typography variant="body2" color="text.secondary">
            {summary}
          </Typography>
        )}
      </Box>

      {items.length > 0 && (
        <>
          <Box component="ul" sx={{ m: 0, mt: 2.5, p: 0, listStyle: "none", display: "grid", gap: 1, maxHeight: 320, overflowY: "auto" }}>
            {items.map((item) => (
              <Box component="li" key={item.id} sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
                <Box sx={{ flexShrink: 0, width: 22, display: "grid", placeItems: "center", pt: 0.25 }}>
                  {item.status === "pending" && <CircularProgress size={16} aria-label="Konwersja" />}
                  {item.status === "done" && <CheckIcon sx={{ fontSize: 20, color: brand.green }} />}
                  {item.status === "error" && <AlertIcon sx={{ fontSize: 20, color: brand.amber }} />}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                    {item.name}
                  </Typography>
                  {item.status === "error" && (
                    <Typography variant="caption" sx={{ color: brand.amber }}>
                      {item.error}
                    </Typography>
                  )}
                  {item.status === "done" && !item.pdf.withKsefNumber && (
                    <Typography variant="caption" color="text.secondary">
                      PDF bez numeru KSeF i kodu QR: numer odczytujemy z nazwy pliku, a ta go nie zawiera. Pliki z
                      KSeFast i z portalu MF mają go w nazwie.
                    </Typography>
                  )}
                </Box>
              </Box>
            ))}
          </Box>

          <Box sx={{ mt: 2.5, display: "flex", gap: 1.25, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              color="secondary"
              size="large"
              disabled={done.length === 0 || pending || zipping}
              onClick={() => void handleDownload()}
              startIcon={<DownloadIcon />}
              sx={{
                color: "#04210f",
                background: brand.gradientCta,
                // Gradient przykrywał domyślny wygląd wyłączonego przycisku – wyglądał na aktywny.
                "&.Mui-disabled": { background: "rgba(148,163,184,.16)", color: "text.disabled" },
              }}
            >
              {pending
                ? "Konwertuję…"
                : done.length <= 1
                  ? "Pobierz PDF"
                  : `Pobierz ${done.length} PDF w ZIP`}
            </Button>
            <Button
              variant="outlined"
              onClick={() => {
                setItems([]);
                setSkipped(0);
              }}
              disabled={pending}
              startIcon={<RefreshIcon />}
            >
              Wyczyść
            </Button>
          </Box>
        </>
      )}
    </GlowCard>
  );
};

export default XmlToPdfConverter;
