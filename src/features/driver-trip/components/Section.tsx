import { View } from "react-native";

import { Card } from "@/components/shared";
import { Text } from "@/components/ui";

import type { ReactNode } from "react";

/** A titled block of the delivery / incident forms: a plain section title over one card (ui-style.md §5). */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-[8px]">
      <Text accessibilityRole="header" weight="semibold" className="mt-[12px]">
        {title}
      </Text>
      <Card className="gap-[16px] p-[16px]">{children}</Card>
    </View>
  );
}
