import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { assertSameOrigin } from "@/lib/server/request-context";
import {
  providerErrorResponse,
  providerJson,
  readProviderJson,
  requireProviderOwner,
} from "@/lib/server/provider-http";
import { parseUpdateConnection } from "@/lib/server/provider-validation";

export async function PATCH(
  request: Request,
  context: RouteContext<"/api/provider/connections/[id]">,
): Promise<Response> {
  let setCookie: string | undefined;
  try {
    assertSameOrigin(request);
    const runtime = getPrototypeRuntime();
    const { id } = await context.params;
    const body = await readProviderJson(request);
    const owner = requireProviderOwner(request, runtime, { write: true });
    setCookie = owner.setCookie;
    const connection = await runtime.providers.updateConnection(
      owner.guestHash,
      id,
      parseUpdateConnection(body),
    );
    return providerJson(
      { catalogue: runtime.providers.catalogue(owner.guestHash), connection },
      { setCookie },
    );
  } catch (error) {
    return providerErrorResponse(error, setCookie);
  }
}

export async function DELETE(
  request: Request,
  context: RouteContext<"/api/provider/connections/[id]">,
): Promise<Response> {
  let setCookie: string | undefined;
  try {
    assertSameOrigin(request);
    const runtime = getPrototypeRuntime();
    const { id } = await context.params;
    const owner = requireProviderOwner(request, runtime, { write: true });
    setCookie = owner.setCookie;
    runtime.providers.deleteConnection(owner.guestHash, id);
    return providerJson(
      { catalogue: runtime.providers.catalogue(owner.guestHash) },
      { setCookie },
    );
  } catch (error) {
    return providerErrorResponse(error, setCookie);
  }
}
