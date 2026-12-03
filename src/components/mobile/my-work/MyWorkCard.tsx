import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { MOBILE_LABELS, MOBILE_ROUTES } from "@/constants/mobile";
import { MY_WORK_LABELS } from "@/constants/mobile/my-work";

import { useThemeColors } from "@/hooks/use-theme-colors";

import { Card } from "@/components/shared/Card";
import { Button, Skeleton, Text } from "@/components/ui";

import { NONE } from "./card-merge";
import { CARD_ROWS } from "./types";

import type { CardData, WorkRow } from "./types";
import type { LucideIcon } from "lucide-react-native";

export const MY_WORK_CARD_TEST_ID = "my-work-card";
export const MY_WORK_ROW_TEST_ID = "my-work-row";
export const MY_WORK_EMPTY_TEST_ID = "my-work-empty";
export const MY_WORK_SKELETON_TEST_ID = "my-work-skeleton";

export type MyWorkCardProps = {
  title: string;
  icon: LucideIcon;
  empty: string;
  /** The existing list "Xem tất cả" opens. */
  listHref: string;
  data: CardData;
};

function Row({ row }: { row: WorkRow }) {
  return (
    <Pressable
      testID={MY_WORK_ROW_TEST_ID}
      accessibilityRole="button"
      accessibilityLabel={row.title}
      // `navigate`, not `push`: a second tap before the screen is up does not stack it twice. `inMyWork`: the
      // screen opens inside this tab, so Back returns here.
      onPress={() => router.navigate(MOBILE_ROUTES.inMyWork(row.href))}
      className="mx-[12px] mb-[8px] min-h-[48px] justify-center gap-[2px] rounded-md bg-bg-subtle px-[12px] py-[10px] active:bg-bg-muted"
    >
      <View className="flex-row items-start justify-between gap-[12px]">
        <Text weight="semibold" numberOfLines={1} className="min-w-0 flex-1">
          {row.title}
        </Text>
        {row.status}
      </View>
      {row.subtitle ? (
        <Text variant="meta" tone="secondary" numberOfLines={2}>
          {row.subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

function Body({ data, empty }: Pick<MyWorkCardProps, "data" | "empty">) {
  if (data.state === "loading") {
    return (
      <View
        testID={MY_WORK_SKELETON_TEST_ID}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={MOBILE_LABELS.loading}
        accessibilityState={{ busy: true }}
        className="gap-[8px] px-[16px] pb-[16px] pt-[4px]"
      >
        <Skeleton className="h-[14px] w-2/3" />
        <Skeleton className="h-[12px] w-1/3" />
      </View>
    );
  }
  // Quiet: a line and a retry, no toast; the other cards keep working.
  if (data.state === "error") {
    return (
      <View className="items-start gap-[4px] px-[16px] pb-[12px]">
        <Text tone="secondary">{MY_WORK_LABELS.loadFailed}</Text>
        <Button variant="ghost" size="sm" label={MY_WORK_LABELS.retry} onPress={data.retry} />
      </View>
    );
  }
  if (data.rows.length === 0) {
    return (
      <View testID={MY_WORK_EMPTY_TEST_ID} className="px-[16px] pb-[16px]">
        <Text tone="secondary">{empty}</Text>
      </View>
    );
  }
  const shown = data.rows.slice(0, CARD_ROWS);
  return (
    <View>
      {shown.map((row) => (
        <Row key={row.key} row={row} />
      ))}
      {data.total > shown.length ? (
        <Text variant="meta" tone="tertiary" className="px-[16px] pb-[8px] pt-[4px]">
          {MY_WORK_LABELS.more(data.total - shown.length)}
        </Text>
      ) : null}
    </View>
  );
}

/** A quick-open card (owner MOB-TAB-0303): the title with its count, a few rows, "Xem tất cả" to the list. */
export function MyWorkCard({ title, icon: Icon, empty, listHref, data }: MyWorkCardProps) {
  const colors = useThemeColors();
  return (
    <Card testID={MY_WORK_CARD_TEST_ID} className="overflow-hidden">
      <View className="flex-row items-center gap-[12px] px-[16px] py-[12px]">
        <Icon size={22} color={colors.accent} />
        <Text weight="semibold" accessibilityRole="header" className="min-w-0 flex-1">
          {data.state === "ready" ? `${title} · ${data.total}` : title}
        </Text>
        <Button
          variant="ghost"
          size="sm"
          label={MY_WORK_LABELS.seeAll}
          onPress={() => router.navigate(MOBILE_ROUTES.inMyWork(listHref))}
        />
      </View>
      <Body data={data} empty={empty} />
    </Card>
  );
}

/** Stands in for the cards while the permissions load: which cards there are is not known yet. */
export function MyWorkPendingCard() {
  return (
    <Card className="overflow-hidden">
      <View className="px-[16px] py-[12px]">
        <Skeleton className="h-[16px] w-1/3" />
      </View>
      <Body data={NONE} empty="" />
    </Card>
  );
}
