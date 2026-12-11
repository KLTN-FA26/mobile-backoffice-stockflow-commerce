import type {
  driverMilestoneSchema,
  driverStopArrivalInputSchema,
  driverStopLineSchema,
  driverStopSchema,
  driverTripDetailSchema,
  driverTripMilestoneInputSchema,
  driverTripRowSchema,
  driverTripStatusSchema,
  driverTripVersionInputSchema,
} from "./schemas";
import type { DRIVER_TRIP_SCOPES } from "@/constants/mobile/driver-trip";
import type { z } from "zod";

export type DriverTripScope = (typeof DRIVER_TRIP_SCOPES)[number];
export type DriverTripStatus = z.infer<typeof driverTripStatusSchema>;
export type DriverTripRow = z.infer<typeof driverTripRowSchema>;
export type DriverStopLine = z.infer<typeof driverStopLineSchema>;
export type DriverStop = z.infer<typeof driverStopSchema>;
export type DriverMilestone = z.infer<typeof driverMilestoneSchema>;
export type DriverTripDetail = z.infer<typeof driverTripDetailSchema>;
export type DriverTripVersionInput = z.infer<typeof driverTripVersionInputSchema>;

export type DriverTripMilestoneInput = z.infer<typeof driverTripMilestoneInputSchema>;
export type DriverStopArrivalInput = z.infer<typeof driverStopArrivalInputSchema>;
