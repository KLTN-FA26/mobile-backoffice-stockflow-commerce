import { AccessibilityInfo, Platform } from "react-native";
import { toast as sonner } from "sonner-native";

type ToastTone = "success" | "error" | "warning" | "info";

/** The web "next step" button: a web route, so the app only keeps the type (shared mutation files pass it) and shows no button. */
export interface ToastActionSpec {
  label: string;
  href: string;
}

/** Web options of the toast call; `id` replaces an earlier toast with the same id, `action` is not shown on mobile. */
export interface ToastOptions {
  id?: string;
  action?: ToastActionSpec;
}

function fire(tone: ToastTone, title: string, description?: string, options?: ToastOptions): void {
  const id = options?.id;
  if (description === undefined && id === undefined) sonner[tone](title);
  else sonner[tone](title, { description, id });
  // Android reads the toast's live region; iOS has none, so it is said here.
  if (Platform.OS === "ios") {
    AccessibilityInfo.announceForAccessibility(
      description === undefined ? title : `${title}. ${description}`,
    );
  }
}

/**
 * Same entry point as the web toast (`@/components/shared/Toast`): `query-factory.ts` requires it
 * by that path from inside its callbacks. It stays this light on purpose — the Toaster and its
 * icons live in `ToastProvider.tsx` (the icon library alone takes seconds to load), so the first
 * toast a mutation fires does not pay for them. Render <ToastProvider /> once, in `AppProviders`.
 */
export const toast = {
  success: (title: string, description?: string, options?: ToastOptions) =>
    fire("success", title, description, options),
  error: (title: string, description?: string, options?: ToastOptions) =>
    fire("error", title, description, options),
  warning: (title: string, description?: string, options?: ToastOptions) =>
    fire("warning", title, description, options),
  info: (title: string, description?: string, options?: ToastOptions) =>
    fire("info", title, description, options),
};
