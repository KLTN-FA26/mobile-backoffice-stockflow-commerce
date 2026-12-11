import type {
  deliveryRecordRequestSchema,
  incidentRequestSchema,
  shipmentCartonSchema,
  uploadKindSchema,
  uploadRequestSchema,
  uploadSlotSchema,
} from "./delivery-schemas";
import type {
  cartonDraftSchema,
  deliveryDraftShape,
  incidentDraftSchema,
  incidentInputSchema,
  localFileSchema,
} from "./input-schemas";
import type {
  deliveryResultSchema,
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

export type DeliveryResult = z.infer<typeof deliveryResultSchema>;
export type ShipmentCarton = z.infer<typeof shipmentCartonSchema>;
export type UploadSlot = z.infer<typeof uploadSlotSchema>;
export type UploadKind = z.infer<typeof uploadKindSchema>;
export type UploadRequest = z.infer<typeof uploadRequestSchema>;
export type DeliveryRecordRequest = z.infer<typeof deliveryRecordRequestSchema>;
export type IncidentRequest = z.infer<typeof incidentRequestSchema>;
export type LocalFile = z.infer<typeof localFileSchema>;
export type CartonDraft = z.infer<typeof cartonDraftSchema>;
export type IncidentDraft = z.infer<typeof incidentDraftSchema>;
export type DeliveryDraft = z.infer<typeof deliveryDraftShape>;
export type IncidentInput = z.input<typeof incidentInputSchema>;
