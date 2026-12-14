import { useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import type { ContextIdentifierType, DateType, SubjectChoice } from "../../types";
import { brand } from "../../theme";
import { ChevronDownIcon } from "../ui/icons";

interface AdvancedOptionsProps {
  contextType: ContextIdentifierType;
  subjectType: SubjectChoice;
  dateType: DateType;
  onContextTypeChange: (value: ContextIdentifierType) => void;
  onSubjectTypeChange: (value: SubjectChoice) => void;
  onDateTypeChange: (value: DateType) => void;
}

const CARDS_VALUE = "cards";

const DATE_TYPE_HELP: Record<DateType, string> = {
  Invoicing: "Data nadania numeru KSeF. Faktura z 31.10 wysłana 2.11 trafi do listopada.",
  Issue: "Data z faktury (pole P_1). Faktura z 31.10 wysłana 2.11 trafi do października.",
  PermanentStorage: "Data trwałego zapisu w KSeF – zwykle chwilę po przyjęciu.",
};

const AdvancedOptions = ({
  contextType,
  subjectType,
  dateType,
  onContextTypeChange,
  onSubjectTypeChange,
  onDateTypeChange,
}: AdvancedOptionsProps) => {
  const [open, setOpen] = useState(false);
  const otherSubject = subjectType === "Subject3" || subjectType === "SubjectAuthorized";
  const changed = contextType !== "Nip" || dateType !== "Invoicing" || otherSubject;

  return (
    <Box>
      <ButtonBase
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="opcje-zaawansowane"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.75,
          px: 0.5,
          py: 0.5,
          borderRadius: 1,
          color: "text.secondary",
          "&:hover": { color: "text.primary" },
          "&.Mui-focusVisible": { outline: `2px solid ${brand.sky}`, outlineOffset: 2, color: "text.primary" },
        }}
      >
        <ChevronDownIcon
          sx={{ fontSize: 18, transition: "transform .25s", transform: open ? "rotate(180deg)" : "none" }}
        />
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Opcje zaawansowane
        </Typography>
        {changed && (
          <Typography
            component="span"
            variant="caption"
            sx={{ px: 0.75, borderRadius: 1, fontWeight: 700, color: brand.amber, border: "1px solid", borderColor: brand.amber }}
          >
            zmienione
          </Typography>
        )}
      </ButtonBase>

      <Collapse in={open} id="opcje-zaawansowane">
        <Box sx={{ display: "grid", gap: 2, pt: 2 }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(0, 1fr)" }, gap: 2 }}>
            <TextField
              select
              label="Rodzaj identyfikatora"
              value={contextType}
              onChange={(event) => onContextTypeChange(event.target.value as ContextIdentifierType)}
              helperText="Prawie zawsze NIP. Pozostałe: oddziały i jednostki wewnętrzne, firmy z UE, sieć Peppol."
              fullWidth
            >
              <MenuItem value="Nip">NIP</MenuItem>
              <MenuItem value="InternalId">Identyfikator wewnętrzny</MenuItem>
              <MenuItem value="NipVatUe">NIP VAT UE</MenuItem>
              <MenuItem value="PeppolId">Peppol ID</MenuItem>
            </TextField>
            <TextField
              select
              label="Miesiąc liczony według daty"
              value={dateType}
              onChange={(event) => onDateTypeChange(event.target.value as DateType)}
              helperText={DATE_TYPE_HELP[dateType]}
              fullWidth
            >
              <MenuItem value="Invoicing">Przyjęcia w KSeF</MenuItem>
              <MenuItem value="Issue">Wystawienia faktury</MenuItem>
              <MenuItem value="PermanentStorage">Trwałego zapisu w KSeF</MenuItem>
            </TextField>
          </Box>
          {/* Sprzedawca/nabywca są wybierane kartami „Rodzaj faktur” – tu tylko pozostałe role. */}
          <TextField
            select
            label="Inna rola na fakturze"
            value={otherSubject ? subjectType : CARDS_VALUE}
            onChange={(event) =>
              onSubjectTypeChange(event.target.value === CARDS_VALUE ? "Subject2" : (event.target.value as SubjectChoice))
            }
            helperText={
              otherSubject
                ? "Ta rola zastępuje wybór z kart „Rodzaj faktur”."
                : "Tylko gdy na fakturze nie jesteś ani sprzedawcą, ani nabywcą."
            }
            fullWidth
          >
            <MenuItem value={CARDS_VALUE}>Brak – według kart „Rodzaj faktur”</MenuItem>
            <MenuItem value="Subject3">Podmiot 3 – np. odbiorca, płatnik, faktor</MenuItem>
            <MenuItem value="SubjectAuthorized">Podmiot upoważniony – np. komornik, organ egzekucyjny</MenuItem>
          </TextField>
        </Box>
      </Collapse>
    </Box>
  );
};

export default AdvancedOptions;
