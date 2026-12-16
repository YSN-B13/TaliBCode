import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { peekGuest } from "@/lib/server/request-context";
import { providerErrorResponse, providerJson } from "@/lib/server/provider-http";

/**
 * Provider catalogue. Public provider metadata is always returned; private
 * connections, models and configuration are returned only for the caller's
 * existing guest identity. Read-only: an unknown guest is not minted here.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const runtime = getPrototypeRuntime();
    const ownerHash = peekGuest(request);
    return providerJson(runtime.providers.catalogue(ownerHash));
  } catch (error) {
    return providerErrorResponse(error);
  }
}
