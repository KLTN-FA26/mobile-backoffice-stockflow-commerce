import { MOVE_ERROR_MESSAGES, MOVE_MESSAGES } from "@/constants/move";

import { ApiError } from "@/lib/api/error";

import { moveFieldErrors } from "./errors-mobile";

const error = (fieldErrors: Record<string, string>) =>
  new ApiError(400, "VALIDATION_FAILED", "x", fieldErrors);

describe("moveFieldErrors", () => {
  it("maps `lpns` / `lpns[i]` to the carton list and ignores fields the form lacks", () => {
    expect(
      moveFieldErrors(
        error({
          "lpns[3]": "an LPN is at most 30 characters",
          toLocation: "toLocation is required",
          requestId: "requestId is required",
        }),
      ),
    ).toEqual({ lpns: MOVE_ERROR_MESSAGES.validation, toLocation: MOVE_MESSAGES.required });
    expect(moveFieldErrors(error({ lpns: "x" }))).toEqual({
      lpns: MOVE_ERROR_MESSAGES.validation,
    });
    expect(moveFieldErrors(new Error("x"))).toEqual({});
  });
});
