import { useLocalSearchParams } from "expo-router";

import { PutawayTaskScreen } from "@/features/putaway/components/PutawayTaskScreen";

export default function PutawayTaskRoute() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  return <PutawayTaskScreen id={taskId} />;
}
