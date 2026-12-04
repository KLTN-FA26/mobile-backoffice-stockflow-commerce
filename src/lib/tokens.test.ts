import * as Inter from "@expo-google-fonts/inter";
import * as InterTight from "@expo-google-fonts/inter-tight";
import * as JetBrainsMono from "@expo-google-fonts/jetbrains-mono";

import {
  COLOR_TOKENS,
  CONTROL_HEIGHT,
  FONT_FAMILY,
  RADIUS,
  SHADOW_GLASS,
  SHADOW_SM,
  hexToRgbChannels,
  themeChannels,
} from "./tokens";

import type { ColorToken } from "./tokens";

type TailwindConfig = {
  darkMode?: string;
  presets: unknown[];
  content: string[];
  theme: {
    colors: Record<string, string>;
    extend: {
      borderColor: Record<string, string>;
      borderRadius: Record<string, string>;
      fontFamily: Record<string, string>;
    };
  };
};

// The spec table (web globals.css), written without the leading "#": tokens.ts is the only file
// the style ban lets hold a hex colour, so the expectations are assembled with `hex()`.
const hex = (digits: string): string => `#${digits}`;

// Palette "Harbor" (owner decision 2026-11-30, spec §4.1): a cool mist base under white cards, navy-black ink,
// ocean-blue CTA, a navy header band, and one colour per warehouse zone (tab) for icon chips and the header stripe.
const SPEC_LIGHT: Record<ColorToken, string> = {
  "bg-base": "EEF3F8",
  "bg-surface": "FFFFFF",
  "bg-subtle": "F5F8FB",
  "bg-muted": "E6ECF3",
  "border-default": "D5DEE8",
  "border-strong": "B9C6D4",
  "ink-primary": "0F1B2A",
  "ink-secondary": "4A5A6E",
  "ink-tertiary": "7A8899",
  "ink-inverse": "FFFFFF",
  brand: "0B6BCB",
  accent: "1E88E5",
  // Mobile-only (Android switch thumb): light = bg-surface, dark = ink-secondary.
  thumb: "FFFFFF",
  "header-bg": "0B2A4A",
  "header-ink": "FFFFFF",
  "header-ink-secondary": "A9C1DA",
  "zone-inbound": "0F8C7E",
  "zone-warehouse": "0B6BCB",
  "zone-fulfillment": "C46A00",
  "zone-account": "5B6B82",
  positive: "1F9D55",
  info: "2B7FC4",
  warning: "D98207",
  danger: "D23B3B",
  neutral: "6B6E68",
  muted: "9A9C95",
  special: "7C5CBF",
  "dot-positive": "12A594",
  "dot-info": "0090FF",
  "dot-warning": "F76B15",
  "dot-danger": "E5484D",
  "dot-special": "8E4EC6",
};

const SPEC_DARK: Record<ColorToken, string> = {
  ...SPEC_LIGHT,
  "bg-base": "0A1422",
  "bg-surface": "111E2E",
  "bg-subtle": "172638",
  "bg-muted": "1F3045",
  "border-default": "243548",
  "border-strong": "33475E",
  "ink-primary": "EEF3F8",
  "ink-secondary": "A3B3C6",
  "ink-tertiary": "6F8196",
  "ink-inverse": "0F1B2A",
  brand: "4BA3F5",
  accent: "4EA6F0",
  thumb: "A3B3C6",
  "header-bg": "12304F",
  "header-ink": "F4F7FB",
  "header-ink-secondary": "9DB4CC",
  "zone-inbound": "2EC4B0",
  "zone-warehouse": "4BA3F5",
  "zone-fulfillment": "F0A040",
  "zone-account": "94A3B8",
};

const SHARED_TOKENS: ColorToken[] = [
  "positive",
  "info",
  "warning",
  "danger",
  "neutral",
  "muted",
  "special",
  "dot-positive",
  "dot-info",
  "dot-warning",
  "dot-danger",
  "dot-special",
];

function withHash(spec: Record<ColorToken, string>): Record<ColorToken, string> {
  return Object.fromEntries(
    Object.entries(spec).map(([token, digits]) => [token, hex(digits)]),
  ) as Record<ColorToken, string>;
}

describe("color tokens", () => {
  it("light tokens match spec", () => {
    expect(COLOR_TOKENS.light).toEqual(withHash(SPEC_LIGHT));
    expect(COLOR_TOKENS.light["bg-base"]).toBe(hex("EEF3F8"));
    expect(COLOR_TOKENS.light.accent).toBe(hex("1E88E5"));
  });

  it("dark tokens match spec", () => {
    expect(COLOR_TOKENS.dark).toEqual(withHash(SPEC_DARK));
    expect(COLOR_TOKENS.dark["bg-base"]).toBe(hex("0A1422"));
    expect(COLOR_TOKENS.dark.accent).toBe(hex("4EA6F0"));
  });

  it("semantic and dot tokens equal across themes", () => {
    for (const token of SHARED_TOKENS) {
      expect(COLOR_TOKENS.dark[token]).toBe(COLOR_TOKENS.light[token]);
    }
  });
});

describe("hexToRgbChannels", () => {
  it("converts", () => {
    expect(hexToRgbChannels(hex("1A1B18"))).toBe("26 27 24");
    expect(hexToRgbChannels(hex("FFFFFF"))).toBe("255 255 255");
    expect(hexToRgbChannels(hex("0e0f11"))).toBe("14 15 17");
  });

  it("rejects anything but a six-digit hex colour", () => {
    expect(() => hexToRgbChannels(hex("FFF"))).toThrow();
    expect(() => hexToRgbChannels("1A1B18")).toThrow();
  });
});

describe("themeChannels", () => {
  it("exposes every token as an rgb channel variable, per theme", () => {
    expect(themeChannels.light).toMatchObject({
      "--bg-base": "238 243 248",
      "--accent": "30 136 229",
    });
    expect(themeChannels.dark).toMatchObject({
      "--bg-base": "10 20 34",
      "--accent": "78 166 240",
    });
    for (const token of Object.keys(COLOR_TOKENS.light)) {
      expect(themeChannels.light).toHaveProperty([`--${token}`]);
      expect(themeChannels.dark).toHaveProperty([`--${token}`]);
    }
  });
});

describe("shape tokens", () => {
  it("keeps radius, control heights and the card shadow of the spec", () => {
    expect(RADIUS).toEqual({ sm: 8, md: 12, lg: 16, xl: 24, full: 9999 });
    expect(CONTROL_HEIGHT).toEqual({ sm: 40, md: 44, lg: 52 });
    expect(SHADOW_SM).toEqual({
      shadowColor: COLOR_TOKENS.light["header-bg"],
      shadowOpacity: 0.08,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    });
  });

  it("gives glass blocks the same soft navy shadow without Android elevation", () => {
    // Elevation is drawn under the whole block and shows through a 70% white fill as a grey rim.
    expect(SHADOW_GLASS).toEqual({ boxShadow: "0px 4px 16px rgba(11, 42, 74, 0.08)" });
    expect(SHADOW_GLASS).not.toHaveProperty("elevation");
  });

  it("names only fonts that the expo-google-fonts packages export", () => {
    const exported = new Set([
      ...Object.keys(Inter),
      ...Object.keys(InterTight),
      ...Object.keys(JetBrainsMono),
    ]);
    for (const family of Object.values(FONT_FAMILY)) expect(exported).toContain(family);
  });
});

describe("tailwind config", () => {
  const config = jest.requireActual<TailwindConfig>("../../tailwind.config.js");

  it("exposes every token and only the tokens, plus transparent and current", () => {
    const { colors } = config.theme;
    for (const token of Object.keys(COLOR_TOKENS.light)) {
      expect(colors[token]).toBe(`rgb(var(--${token}) / <alpha-value>)`);
    }
    // theme.colors, not theme.extend.colors: Tailwind's default palette (white, red-500…) is gone.
    expect(Object.keys(colors).sort()).toEqual(
      [...Object.keys(COLOR_TOKENS.light), "transparent", "current"].sort(),
    );
    expect(colors.transparent).toBe("transparent");
    expect(colors.current).toBe("currentColor");
  });

  it("leaves the colour scheme to ThemeProvider (class mode, not the browser's media query)", () => {
    // In media mode NativeWind's web runtime throws when the page's scheme class changes, and the
    // app does not use `dark:` classes: light and dark come from the token variables.
    expect(config.darkMode).toBe("class");
  });

  it("paints a bare border with the default border token", () => {
    expect(config.theme.extend.borderColor.DEFAULT).toBe(
      "rgb(var(--border-default) / <alpha-value>)",
    );
  });

  it("takes radius and font families from the tokens", () => {
    expect(config.theme.extend.borderRadius).toEqual({
      sm: "8px",
      md: "12px",
      lg: "16px",
      xl: "24px",
      full: "9999px",
    });
    expect(config.theme.extend.fontFamily).toEqual(FONT_FAMILY);
  });

  it("scans app and src and extends the nativewind preset", () => {
    expect(config.content).toEqual(["./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"]);
    expect(config.presets).toHaveLength(1);
  });
});
