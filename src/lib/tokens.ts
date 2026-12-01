/**
 * Design tokens: the one file in app/ and src/ that may contain a hex colour. Palette "Harbor" (owner
 * decision 2026-11-30, spec §4.1): the web's Ink + Blue structure, recoloured for the phone — a cool mist
 * base under white cards, navy-black ink, an ocean-blue CTA, a navy header band, and one colour per
 * warehouse zone (the tabs) for icon chips and the header stripe. Status tones and dots stay the web's.
 *
 * Components never read the hex values. `ThemeProvider` turns them into CSS variables
 * (`themeChannels`), `tailwind.config.js` maps every token to `rgb(var(--token) / <alpha-value>)`,
 * and icons or the status bar get hex through `useThemeColors()`.
 *
 * Tailwind loads this file in plain Node (it is required by `tailwind.config.js`), and so does
 * `app.config.ts` (through jiti, for the splash background), so it must not import
 * anything that needs React Native at runtime. Types only.
 */
import type { ViewStyle } from "react-native";

export type Scheme = "light" | "dark";

/** Tokens whose value differs between light and dark. */
type ThemedToken =
  | "bg-base"
  | "bg-surface"
  | "bg-subtle"
  | "bg-muted"
  | "border-default"
  | "border-strong"
  | "ink-primary"
  | "ink-secondary"
  | "ink-tertiary"
  | "ink-inverse"
  | "brand"
  | "accent"
  | "thumb"
  | "header-bg"
  | "header-ink"
  | "header-ink-secondary"
  | "zone-inbound"
  | "zone-warehouse"
  | "zone-fulfillment"
  | "zone-account";

/** Tokens that keep one value in both themes: the seven status tones and the status dots. */
type SharedToken =
  | "positive"
  | "info"
  | "warning"
  | "danger"
  | "neutral"
  | "muted"
  | "special"
  | "dot-positive"
  | "dot-info"
  | "dot-warning"
  | "dot-danger"
  | "dot-special";

export type ColorToken = ThemedToken | SharedToken;

/** CSS variables as `vars()` takes them, e.g. `{ "--bg-base": "246 246 246" }`. */
export type ThemeVariables = Record<`--${string}`, string>;

const LIGHT_THEMED: Record<ThemedToken, string> = {
  "bg-base": "#EEF3F8",
  "bg-surface": "#FFFFFF",
  "bg-subtle": "#F5F8FB",
  "bg-muted": "#E6ECF3",
  "border-default": "#D5DEE8",
  "border-strong": "#B9C6D4",
  "ink-primary": "#0F1B2A",
  "ink-secondary": "#4A5A6E",
  "ink-tertiary": "#7A8899",
  "ink-inverse": "#FFFFFF",
  brand: "#0B6BCB",
  accent: "#1E88E5",
  thumb: "#FFFFFF",
  // The header band: navy behind white title text (14.5:1) and a soft blue second line (7.8:1).
  "header-bg": "#0B2A4A",
  "header-ink": "#FFFFFF",
  "header-ink-secondary": "#A9C1DA",
  // One colour per zone (tab), for icons and the header stripe only — never body text (≥ 3.8:1 on white).
  "zone-inbound": "#0F8C7E",
  "zone-warehouse": "#0B6BCB",
  "zone-fulfillment": "#C46A00",
  "zone-account": "#5B6B82",
};

const DARK_THEMED: Record<ThemedToken, string> = {
  "bg-base": "#0A1422",
  "bg-surface": "#111E2E",
  "bg-subtle": "#172638",
  "bg-muted": "#1F3045",
  "border-default": "#243548",
  "border-strong": "#33475E",
  "ink-primary": "#EEF3F8",
  "ink-secondary": "#A3B3C6",
  "ink-tertiary": "#6F8196",
  "ink-inverse": "#0F1B2A",
  brand: "#4BA3F5",
  accent: "#4EA6F0",
  // Android's switch thumb overhangs its track, so it sits on the card: the surface colour (white in
  // light) would vanish on the dark card. Mobile-only token; both values already exist in the palette.
  thumb: "#A3B3C6",
  "header-bg": "#12304F",
  "header-ink": "#F4F7FB",
  "header-ink-secondary": "#9DB4CC",
  "zone-inbound": "#2EC4B0",
  "zone-warehouse": "#4BA3F5",
  "zone-fulfillment": "#F0A040",
  "zone-account": "#94A3B8",
};

// `dot-*` are brighter than the tones above: they colour dots and tool icons only, never text.
const SHARED: Record<SharedToken, string> = {
  positive: "#1F9D55",
  info: "#2B7FC4",
  warning: "#D98207",
  danger: "#D23B3B",
  neutral: "#6B6E68",
  muted: "#9A9C95",
  special: "#7C5CBF",
  "dot-positive": "#12A594",
  "dot-info": "#0090FF",
  "dot-warning": "#F76B15",
  "dot-danger": "#E5484D",
  "dot-special": "#8E4EC6",
};

export const COLOR_TOKENS: Record<Scheme, Record<ColorToken, string>> = {
  light: { ...LIGHT_THEMED, ...SHARED },
  dark: { ...DARK_THEMED, ...SHARED },
};

const HEX_COLOR = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/;

/** `"#1A1B18"` becomes `"26 27 24"`, the channel form `rgb(var(--token) / <alpha-value>)` needs. */
export function hexToRgbChannels(hex: string): string {
  const match = HEX_COLOR.exec(hex);
  if (match === null) throw new Error(`Expected a #RRGGBB colour, got "${hex}"`);
  return match
    .slice(1)
    .map((pair) => parseInt(pair, 16))
    .join(" ");
}

function toVariables(colors: Record<ColorToken, string>): ThemeVariables {
  return Object.fromEntries(
    Object.entries(colors).map(([token, hex]) => [`--${token}`, hexToRgbChannels(hex)]),
  );
}

/** Every token as `--<token>: "r g b"`, per scheme. `ThemeProvider` hands these to `vars()`. */
export const themeChannels: Record<Scheme, ThemeVariables> = {
  light: toVariables(COLOR_TOKENS.light),
  dark: toVariables(COLOR_TOKENS.dark),
};

/** `ui-style.md` §2: sm badges/chips, md fields/buttons, lg cards, xl sheets/accent block, full pills. */
export const RADIUS = { sm: 8, md: 12, lg: 16, xl: 24, full: 9999 } as const;

export const CONTROL_HEIGHT = { sm: 40, md: 44, lg: 52 } as const;

/**
 * Motion durations (spec §4.3: 120–180 ms): `standard` for what moves into or out of view (a sheet,
 * a toast arriving), `fast` for what leaves or answers a touch.
 */
export const MOTION_MS = { fast: 120, standard: 180 } as const;

/**
 * The card shadow (`ui-style.md` §1): soft and wide, tinted with the header navy so it reads blue on
 * the mist background; it replaces the card border. iOS shadow props plus Android `elevation`.
 */
export const SHADOW_SM: ViewStyle = {
  shadowColor: COLOR_TOKENS.light["header-bg"],
  shadowOpacity: 0.08,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

/**
 * The same shadow for glass blocks (`GLASS_CARD_CLASS`, the glass panel). Android draws `elevation` under the whole
 * block, so through a 70% white fill it shows as a grey rim around a lighter middle; an outer `boxShadow` is drawn
 * only outside the block, on both platforms.
 */
export const SHADOW_GLASS: ViewStyle = {
  boxShadow: `0px 4px 16px rgba(${hexToRgbChannels(COLOR_TOKENS.light["header-bg"]).split(" ").join(", ")}, 0.08)`,
};

/** Family names as `@expo-google-fonts/*` registers them; `useFonts` loads them (root layout). */
export const FONT_FAMILY = {
  sans: "Inter_400Regular",
  sansMedium: "Inter_500Medium",
  sansSemibold: "Inter_600SemiBold",
  sansBold: "Inter_700Bold",
  display: "InterTight_600SemiBold",
  displayBold: "InterTight_700Bold",
  mono: "JetBrainsMono_400Regular",
  monoSemibold: "JetBrainsMono_600SemiBold",
} as const;
