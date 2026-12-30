"use client";

import { useState } from "react";
import Modal from "@shared/presentation/ui/Modal";
import Button from "@shared/presentation/ui/Button";
import RequestAbsenceForm, {
  EditableShift,
} from "@shift-replacements/presentation/components/RequestAbsenceForm";
import type { AbsenceReasonOption } from "@shift-replacements/presentation/components/absenceMotivoForm";

interface EditRequestButtonProps {
  shift: EditableShift;
  specialties: { id: string; name: string }[];
  reasons: AbsenceReasonOption[];
}

export default function EditRequestButton({ shift, specialties, reasons }: EditRequestButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Editar
      </Button>
      {open && (
        <Modal isOpen onClose={() => setOpen(false)} title="Editar solicitud">
          <RequestAbsenceForm
            specialties={specialties}
            reasons={reasons}
            shift={shift}
            onDone={() => setOpen(false)}
          />
        </Modal>
      )}
    </>
  );
}
