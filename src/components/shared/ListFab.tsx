import { Plus } from "lucide-react-native";
import { View } from "react-native";

import { SHADOW_SM } from "@/lib/tokens";

import { useBottomClearance } from "@/components/mobile/use-bottom-clearance";
import { Button } from "@/components/ui";

import type { LucideIcon } from "lucide-react-native";

export const LIST_FAB_TEST_ID = "list-fab";

export type ListFabProps = {
  label: string;
  /** Defaults to a plus: the button creates a record. */
  icon?: LucideIcon;
  onPress: () => void;
};

const FAB_MARGIN = 16;

/** The room a list leaves under its last row so the FAB never covers it: 52 high + 2 x 16. */
export const FAB_CLEARANCE = 84;

/**
 * The extended FAB of a list, bottom right. Render it only for a user who may create the record.
 * The wrapper carries the shadow and a matching fill, so Android's elevation has a surface.
 */
export function ListFab({ label, icon = Plus, onPress }: ListFabProps) {
  // Clear of the system navigation bar when no tab bar sits below the list (a list is a pushed screen).
  const clearance = useBottomClearance();
  return (
    <View
      testID={LIST_FAB_TEST_ID}
      className="absolute right-4 rounded-full bg-brand"
      style={[SHADOW_SM, { bottom: FAB_MARGIN + clearance }]}
    >
      <Button
        size="lg"
        icon={icon}
        label={label}
        onPress={onPress}
        className="rounded-full px-[20px]"
      />
    </View>
  );
}
