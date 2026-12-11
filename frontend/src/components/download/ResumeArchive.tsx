import { useRef, useState, type ChangeEvent } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import { preloadArchiveService } from "../../hooks/useDownloadInvoices";
import { describeScope } from "../../lib/downloadScope";
import { parseResumeManifest, type ResumeData } from "../../lib/resumeManifest";

interface ResumeArchiveProps {
  resume: ResumeData | null;
  onResumeChange: (resume: ResumeData | null) => void;
}

/** Dokończenie częściowej paczki (limit KSeF) po zamknięciu karty: wskazujesz ZIP, reszta jest w jego manifeście. */
const ResumeArchive = ({ resume, onResumeChange }: ResumeArchiveProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const { readArchiveManifest } = await preloadArchiveService();
      onResumeChange(parseResumeManifest(await readArchiveManifest(file)));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Nie udało się odczytać paczki.");
    } finally {
      // Ten sam plik można wskazać ponownie.
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  if (resume) {
    return (
      <Alert
        severity="info"
        action={
          <Button color="inherit" size="small" onClick={() => onResumeChange(null)}>
            Anuluj
          </Button>
        }
      >
        <b>Dokańczasz paczkę: {describeScope(resume.scope)}</b>
        <br />
        Brakujące faktury: {resume.ksefNumbers.length}. Podaj token i NIP tej samej firmy, a pobierzemy tylko je.
      </Alert>
    );
  }

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" component="div">
        Masz niepełną paczkę?{" "}
        <Button
          size="small"
          onClick={() => inputRef.current?.click()}
          sx={{ p: 0, minWidth: 0, verticalAlign: "baseline", textAlign: "left", textDecoration: "underline" }}
        >
          Wskaż ten plik ZIP i dokończ pobieranie
        </Button>
      </Typography>
      <input
        ref={inputRef}
        type="file"
        accept=".zip"
        hidden
        aria-label="Niepełna paczka ZIP"
        onChange={handleFile}
      />
      {error && (
        <Alert severity="error" sx={{ mt: 1 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
    </Box>
  );
};

export default ResumeArchive;
