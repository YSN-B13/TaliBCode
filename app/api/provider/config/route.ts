import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { assertSameOrigin } from "@/lib/server/request-context";
import {
  providerErrorResponse,
  providerJson,
  readProviderJson,
  requireProviderOwner,
} from "@/lib/server/provider-http";
import { parseConfigurationUpdate } from "@/lib/server/provider-validation";

export async function PATCH(request: Request): Promise<Response> {
  let setCookie: string | undefined;
  try {
    assertSameOrigin(request);
    const runtime = getPrototypeRuntime();
    const body = await readProviderJson(request);
    const owner = requireProviderOwner(request, runtime, { write: true });
    setCookie = owner.setCookie;
    const config = runtime.providers.updateConfiguration(
      owner.guestHash,
      parseConfigurationUpdate(body),
    );
    return providerJson(
      { catalogue: runtime.providers.catalogue(owner.guestHash), config },
      { setCookie },
    );
  } catch (error) {
    return providerErrorResponse(error, setCookie);
  }
}
