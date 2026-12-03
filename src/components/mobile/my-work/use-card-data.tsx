/**
 * The data of each "Việc của tôi" card (owner MOB-TAB-0303). Every card is the existing list query of its
 * screen — the same hooks, so a mutation that refreshes the list refreshes the card — narrowed to the
 * signed-in user and the working warehouse (N9). UI-only gating: Backend phải re-check every request.
 */
import { LOAD_STATUS, UI_LABELS } from "@/constants";
import { CYCLE_COUNT_STATUS } from "@/constants/cycle-count";
import { MOBILE_ROUTES } from "@/constants/mobile";
import { MY_WORK_LABELS } from "@/constants/mobile/my-work";
import { PACK_API_STATUSES } from "@/constants/statuses";

import { useCartonCheckQueueList, useFulfillmentTaskList } from "@/features/fulfillment";
import { useMyCycleCounts } from "@/features/inventory";
import { tripProgress, useCurrentTrip } from "@/features/putaway";
import { useLoads } from "@/features/shipping/queries";

import { StatusDot } from "@/components/shared";

import { merge, NONE, useScope } from "./card-merge";

import type { CardData } from "./types";

const PACKING = MY_WORK_LABELS.cards.packing;

/** Lấy hàng: my tasks that are not picked yet (Pending, Picking). Staged / Picked are done for the picker. */
export function usePickingCard(): CardData {
  const { userId, warehouseId, ready } = useScope();
  const base = { warehouseId, assignedUserId: userId ?? undefined };
  const picking = useFulfillmentTaskList({ ...base, status: "PICKING" }, { enabled: ready });
  const pending = useFulfillmentTaskList({ ...base, status: "PENDING" }, { enabled: ready });
  return merge(
    [picking, pending],
    (task) => ({
      key: task.taskId,
      title: task.orderNumber ?? task.taskNumber ?? task.taskId,
      subtitle: task.taskNumber ?? undefined,
      status: <StatusDot domain="pick" status={task.pickStatus} />,
      href: MOBILE_ROUTES.picking.task(task.taskId),
    }),
    ready,
  );
}

/** Kiểm thùng: the sessions I am checking (In Progress, started by me), then the waiting queue of my warehouse. */
export function usePackingCard(): CardData {
  const { userId, warehouseId, ready } = useScope();
  const progress = useCartonCheckQueueList(
    { warehouseId, status: PACK_API_STATUSES[1] },
    { enabled: ready },
  );
  const queue = useCartonCheckQueueList(
    { warehouseId, status: PACK_API_STATUSES[0] },
    { enabled: ready },
  );
  // Someone else's open session is not my work.
  const mine = { ...progress, items: progress.items.filter((row) => row.startedBy === userId) };
  const own = { ...mine, totalElements: mine.items.length };
  return merge(
    [own, queue],
    (row) => ({
      key: row.taskId,
      title: row.orderNumber ?? row.taskNumber ?? row.taskId,
      subtitle: [
        row.startedBy === userId ? PACKING.mine : PACKING.queued,
        row.cartonCount === 0
          ? null
          : UI_LABELS.cartonCheck.cartonsCell(row.checkedCount, row.labeledCount, row.cartonCount),
      ]
        .filter(Boolean)
        .join(" · "),
      status: <StatusDot domain="pack" status={row.status} />,
      href: MOBILE_ROUTES.packing.task(row.taskId),
    }),
    ready,
  );
}

/** Cất hàng: my open trip (LOADING / IN_PROGRESS), none when I have not opened one. */
export function usePutawayCard(): CardData {
  const trip = useCurrentTrip();
  const retry = () => void trip.refetch();
  if (trip.isPending) return { ...NONE, retry };
  if (trip.isError) return { state: "error", rows: [], total: 0, retry };
  const data = trip.data;
  if (!data) return { state: "ready", rows: [], total: 0, retry };
  const { placed, total } = tripProgress(data);
  return {
    state: "ready",
    total: 1,
    retry,
    rows: [
      {
        key: data.id,
        title: MY_WORK_LABELS.cards.putaway.tripTitle,
        subtitle: MY_WORK_LABELS.cards.putaway.progress(placed, total),
        href: MOBILE_ROUTES.putaway.myTrip,
      },
    ],
  };
}

/** Kiểm kê: counts handed to me that are not finished (Planned, In Progress), BE `assignedUserId`. */
export function useCycleCountCard(): CardData {
  const { userId, warehouseId, ready } = useScope();
  const base = { warehouseId, assignedUserId: userId ?? "" };
  const doing = useMyCycleCounts(
    { ...base, status: CYCLE_COUNT_STATUS.IN_PROGRESS },
    { enabled: ready },
  );
  const planned = useMyCycleCounts(
    { ...base, status: CYCLE_COUNT_STATUS.PLANNED },
    { enabled: ready },
  );
  return merge(
    [doing, planned],
    (count) => ({
      key: count.id,
      title: count.countNumber,
      subtitle:
        `${count.warehouseName ?? count.warehouseCode ?? ""} ${count.countedCount}/${count.lineCount}`.trim(),
      status: <StatusDot domain="stock" status={count.status} />,
      href: MOBILE_ROUTES.inventory.cycleCount(count.id),
    }),
    ready,
  );
}

/** Xếp xe: the loads of my warehouse that have a vehicle booked or are being loaded. */
export function useLoadsCard(): CardData {
  const { warehouseId, ready } = useScope();
  const loading = useLoads({ warehouseId, status: LOAD_STATUS.LOADING }, { enabled: ready });
  const booked = useLoads({ warehouseId, status: LOAD_STATUS.VEHICLE_BOOKED }, { enabled: ready });
  return merge(
    [loading, booked],
    (load) => ({
      key: load.loadId,
      title: load.code,
      subtitle: [load.carrierName, load.vehiclePlate].filter(Boolean).join(" · ") || undefined,
      status: <StatusDot domain="shipment" status={load.status} />,
      href: MOBILE_ROUTES.loads.detail(load.loadId),
    }),
    ready,
  );
}
