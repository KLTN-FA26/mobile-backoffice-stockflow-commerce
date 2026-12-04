import { View } from "react-native";

import { ROLE_CODE_LABELS } from "@/constants/labels-identity";

import { useAuthStore } from "@/lib/auth/auth-store";
import { SHADOW_GLASS } from "@/lib/tokens";

import { Text } from "@/components/ui";

import { GLASS_CARD_CLASS } from "../GlassPane";

const AVATAR_SIZE = 56;

/** "Bùi Văn Kho" → "BK": the first letters of the first and last words (one word: its first two). */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1] ?? "") : first.slice(1);
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

/**
 * Who is signed in (owner, 2026-11-30): an initials avatar on the brand colour, the name, the
 * username and email quieter, and each role by its Vietnamese name as a chip.
 */
export function IdentityCard() {
  const user = useAuthStore((state) => state.user);
  // Signed out (the gate is about to leave this tab) leaves nobody to show.
  if (user === null) return null;

  const name = user.fullName ?? user.username;

  return (
    <View style={SHADOW_GLASS} className={`gap-[14px] rounded-lg p-[16px] ${GLASS_CARD_CLASS}`}>
      <View className="flex-row items-center gap-[14px]">
        <View
          style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
          className="items-center justify-center rounded-full bg-brand"
        >
          <Text weight="bold" tone="inverse" className="text-[20px] leading-[24px]">
            {initialsOf(name)}
          </Text>
        </View>
        <View className="min-w-0 flex-1 gap-[2px]">
          <Text variant="title" numberOfLines={1}>
            {name}
          </Text>
          {name === user.username ? null : (
            <Text variant="meta" tone="secondary" numberOfLines={1}>
              {user.username}
            </Text>
          )}
          <Text variant="meta" tone="tertiary" numberOfLines={1}>
            {user.email}
          </Text>
        </View>
      </View>
      {user.roles.length === 0 ? null : (
        <View className="flex-row flex-wrap gap-[6px]">
          {user.roles.map((role) => (
            <View key={role} className="rounded-full bg-brand/10 px-[10px] py-[4px]">
              <Text variant="small" weight="semibold" className="text-brand">
                {ROLE_CODE_LABELS[role] ?? role}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
