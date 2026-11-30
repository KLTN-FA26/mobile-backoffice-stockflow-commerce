/**
 * Return receipts (phiếu nhập hàng hoàn) — public API barrel. Mobile ports only the receipt part of web
 * `features/return`; RMA handling, custody and refunds stay on web.
 */
export * from "./errors";
export * from "./lifecycle";
export * from "./mutations";
export * from "./queries";
export * from "./receiving";
export * from "./scan-checks";
export * from "./scan-errors";
export * from "./types";
