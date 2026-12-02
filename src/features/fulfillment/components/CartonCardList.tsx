import { View } from "react-native";

import { UI_LABELS } from "@/constants";

import { Text } from "@/components/ui";

import { sortedCartons } from "../carton-check-selectors";

import { CartonCard } from "./CartonCard";

import type { CartonCheckAccess } from "../carton-check-lifecycle";
import type { Carton, CartonCheckSession } from "../carton-check-types";

const K = UI_LABELS.cartonCheck.cartons;

export type CartonCardListProps = {
  session: CartonCheckSession;
  access: CartonCheckAccess;
  onRemove: (carton: Carton) => void;
};

/**
 * The order's cartons (web `CartonsTable` → cards, N2): state, shipping-label code ("Cần in lại nhãn" when the label is old-style — reprinted on the web) and
 * "Loại thùng" where `cartonActions` allows it. The old "Dán nhãn" button is gone: the check is the LPN + label scan (mục 6).
 */
export function CartonCardList({ session, access, onRemove }: CartonCardListProps) {
  const cartons = sortedCartons(session);
  return (
    <View className="gap-[8px]">
      <Text weight="semibold" className="pt-[12px]">
        {K.title}
      </Text>
      {cartons.length === 0 ? (
        <Text variant="meta" tone="tertiary">
          {K.empty}
        </Text>
      ) : (
        cartons.map((carton) => (
          <CartonCard
            key={carton.lpn}
            carton={carton}
            session={session}
            access={access}
            onRemove={onRemove}
          />
        ))
      )}
    </View>
  );
}
