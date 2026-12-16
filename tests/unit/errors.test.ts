import { describe, expect, it } from "vitest";
import { AppError, isAppError, toAppError, toErrorEnvelope } from "@/lib/domain/errors";

describe("error normalization", () => {
  it("keeps a local AppError instance", () => {
    const error = new AppError("RATE_LIMITED", { retryAfterSeconds: 12 });
    expect(toAppError(error)).toBe(error);
  });

  it("recognizes a structurally identical AppError from another bundle chunk", () => {
    // Production bundlers can duplicate the error module, so `instanceof`
    // fails even though name and code are preserved.
    const foreign = Object.assign(new Error("PROVIDER_UNAVAILABLE"), {
      name: "AppError",
      code: "PROVIDER_UNAVAILABLE",
      status: 503,
    });

    expect(isAppError(foreign)).toBe(true);
    expect(toAppError(foreign).code).toBe("PROVIDER_UNAVAILABLE");
  });

  it("does not treat an unknown or missing code as an AppError", () => {
    expect(isAppError({ name: "AppError", code: "NOT_A_CODE" })).toBe(false);
    expect(isAppError({ name: "AppError" })).toBe(false);
    expect(isAppError({ code: "PROVIDER_UNAVAILABLE" })).toBe(false);
    expect(isAppError("PROVIDER_UNAVAILABLE")).toBe(false);
  });

  it("maps anything unrecognized to INTERNAL_ERROR", () => {
    expect(toAppError(new Error("boom")).code).toBe("INTERNAL_ERROR");
    expect(toAppError(undefined).code).toBe("INTERNAL_ERROR");
  });

  it("omits retryAfterSeconds from the envelope when it is not set", () => {
    expect(toErrorEnvelope(new AppError("PROVIDER_UNAVAILABLE"))).toEqual({
      error: { code: "PROVIDER_UNAVAILABLE" },
    });
    expect(toErrorEnvelope(new AppError("RATE_LIMITED", { retryAfterSeconds: 9 }))).toEqual({
      error: { code: "RATE_LIMITED", retryAfterSeconds: 9 },
    });
  });
});
