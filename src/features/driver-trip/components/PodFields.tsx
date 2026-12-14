import { DELIVERY_LABELS as L } from "@/constants/mobile";

import { Textarea } from "@/components/ui";

import { PhotoPicker } from "./PhotoPicker";

import type { LocalFile } from "../types";

export type PodFieldsProps = {
  pod: readonly LocalFile[];
  onPod: (files: LocalFile[]) => void;
  reservation: string;
  onReservation: (text: string) => void;
  errors: { pod?: string; reservation?: string };
};

/**
 * The signed delivery note (POD, 1–5 photos or PDFs, required whenever a carton is received — BR-50, docs 09 §4.3 step 3) and the
 * customer's reservation ("2 thùng móp vỏ, đã nhận" — the basis of a later claim).
 */
export function PodFields({ pod, onPod, reservation, onReservation, errors }: PodFieldsProps) {
  return (
    <>
      <PhotoPicker
        label={L.pod}
        hint={L.podHint}
        value={pod}
        onChange={onPod}
        prefix="pod"
        allowPdf
        error={errors.pod}
      />
      <Textarea
        label={L.reservation}
        hint={L.reservationHint}
        value={reservation}
        onChangeText={onReservation}
        error={errors.reservation}
      />
    </>
  );
}
