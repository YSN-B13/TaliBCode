import type { Telemetry, TelemetryEvent } from "@/lib/application/ports";

/**
 * Content-free operational telemetry. Only counts, ids and codes are emitted;
 * prompts, completions, code, cookies and raw IP addresses never reach this
 * interface by construction.
 */
export class ConsoleTelemetry implements Telemetry {
  turn(event: TelemetryEvent): void {
    console.info(JSON.stringify({ ...event, event: "talib.turn" }));
  }
}

export class NoopTelemetry implements Telemetry {
  turn(): void {
    // Intentionally empty.
  }
}

export function createTelemetry(): Telemetry {
  if (process.env.TALIB_TELEMETRY === "off") return new NoopTelemetry();
  return new ConsoleTelemetry();
}
