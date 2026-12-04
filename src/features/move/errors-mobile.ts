/**
 * Mobile-only (web's move form became a per-carton table and dropped it): server `fieldErrors` (BE @Valid, English
 * text) → the form field they belong to, with our own Vietnamese wording.
 */
import { MOVE_ERROR_MESSAGES, MOVE_MESSAGES } from "@/constants/move";

import { ApiError } from "@/lib/api/error";

import type { MoveCreateInput } from "./types";

// BE names an element of the list as `lpns[3]`: every `lpns…` key belongs to the carton list.
const FIELD_MESSAGES: Record<keyof MoveCreateInput, string> = {
  lpns: MOVE_ERROR_MESSAGES.validation,
  toLocation: MOVE_MESSAGES.required,
};

export function moveFieldErrors(error: unknown): Partial<Record<keyof MoveCreateInput, string>> {
  if (!(error instanceof ApiError) || !error.fieldErrors) return {};
  const fields = Object.keys(error.fieldErrors);
  const result: Partial<Record<keyof MoveCreateInput, string>> = {};
  for (const field of Object.keys(FIELD_MESSAGES) as (keyof MoveCreateInput)[]) {
    if (fields.some((name) => name === field || name.startsWith(`${field}[`))) {
      result[field] = FIELD_MESSAGES[field];
    }
  }
  return result;
}
