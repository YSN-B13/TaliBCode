import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { assertSameOrigin, peekGuest } from "@/lib/server/request-context";
import {
  providerErrorResponse,
  providerJson,
  readProviderJson,
  requireProviderOwner,
} from "@/lib/server/provider-http";
import { parseCreateConnection } from "@/lib/server/provider-validation";

export async function GET(request: Request): Promise<Response> {
  try {
    const runtime = getPrototypeRuntime();
    const ownerHash = peekGuest(request);
    return providerJson({
      connections: ownerHash ? runtime.providers.listConnections(ownerHash) : [],
      config: runtime.providers.catalogue(ownerHash).config,
    });
  } catch (error) {
    return providerErrorResponse(error);
  }
}

export async function POST(request: Request): Promise<Response> {
  let setCookie: string | undefined;
  try {
    assertSameOrigin(request);
    const runtime = getPrototypeRuntime();
    const body = await readProviderJson(request);
    const owner = requireProviderOwner(request, runtime, { write: true });
    setCookie = owner.setCookie;
    const input = parseCreateConnection(body);
    const connection = await runtime.providers.createConnection(owner.guestHash, input);
    return providerJson(
      {
        catalogue: runtime.providers.catalogue(owner.guestHash),
        connection,
      },
      { status: 201, setCookie },
    );
  } catch (error) {
    return providerErrorResponse(error, setCookie);
  }
}
