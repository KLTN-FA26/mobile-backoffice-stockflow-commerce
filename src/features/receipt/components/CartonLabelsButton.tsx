import { Printer } from "lucide-react-native";

import { RECEIPT_CARTON_LABELS } from "@/constants";

import { usePermissionChecker } from "@/lib/auth";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui";

import { canPrintCartonLabels } from "../carton-actions";
import { openCartonLabels } from "../carton-api";
import { usePrintCartonLabels } from "../carton-mutations";
import { receiptErrorMessage } from "../errors";

import type { ReceiptLineDto } from "../types";

/**
 * The labels of a line's cartons as a PDF, opened in the phone's viewer (in ấn chỉ xem — D4).
 * // ASSUMPTION (open-question P1-1): A4 sheet format; the web lets the user pick A4 or thermal roll.
 * Backend phải re-check: inventory-stock-packages:CREATE (StockPackageController).
 */
export function CartonLabelsButton({ line }: { line: ReceiptLineDto }) {
  const can = usePermissionChecker();
  const print = usePrintCartonLabels();
  // The web's gate: may create stock packages and the line still has live cartons (RECEIVING / IN_STOCK).
  if (!canPrintCartonLabels(line, can)) return null;

  return (
    <Button
      size="sm"
      variant="secondary"
      icon={Printer}
      label={RECEIPT_CARTON_LABELS.printLine}
      loading={print.isPending}
      onPress={() =>
        print.mutate(
          { receiptLineId: line.id, format: "A4_SHEET" },
          {
            onSuccess: (pdf) => void openCartonLabels(pdf),
            onError: (error) => toast.error(receiptErrorMessage(error)),
          },
        )
      }
    />
  );
}
