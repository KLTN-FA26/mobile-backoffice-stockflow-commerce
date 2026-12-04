import { allPrintedSession } from "./carton-check";

import type { CartonCheckSessionDto } from "../carton-check-types";

/** Mobile: `allPrintedSession` with overrides (the print-set tests change `printSet`, cartons, lines). */
export const printedSession = (overrides: Partial<CartonCheckSessionDto> = {}) => ({
  ...allPrintedSession(),
  ...overrides,
});
