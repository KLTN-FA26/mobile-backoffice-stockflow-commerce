import type { ReactNode } from "react";

/** One task a card opens straight into. */
export type WorkRow = {
  key: string;
  title: string;
  subtitle?: string;
  status?: ReactNode;
  href: string;
};

export type CardState = "loading" | "error" | "ready";

/** What a card draws: the rows to show, how many there are in all, and where "Xem tất cả" goes. */
export type CardData = {
  state: CardState;
  rows: WorkRow[];
  total: number;
  retry: () => void;
};

/** How many rows a card shows; the rest is behind "Xem tất cả". */
export const CARD_ROWS = 3;
