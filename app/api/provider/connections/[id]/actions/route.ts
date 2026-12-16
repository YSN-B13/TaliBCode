import { getPrototypeRuntime } from "@/lib/infrastructure/runtime";
import { assertSameOrigin } from "@/lib/server/request-context";
import {
  providerErrorResponse,
  providerJson,
  readProviderJson,
  requireProviderOwner,
} from "@/lib/server/provider-http";
import { parseProviderAction } from "@/lib/server/provider-validation";

export async function POST(
  request: Request,
  context: RouteContext<"/api/provider/connections/[id]/actions">,
): Promise<Response> {
  let setCookie: string | undefined;
  try {
    assertSameOrigin(request);
    const runtime = getPrototypeRuntime();
    const { id } = await context.params;
    const body = await readProviderJson(request);
    const owner = requireProviderOwner(request, runtime, { write: true });
    setCookie = owner.setCookie;
    const action = parseProviderAction(body);
    const manager = runtime.providers;

    let connection;
    switch (action.action) {
      case "test":
        connection = await manager.testConnection(owner.guestHash, id);
        break;
      case "discover":
        connection = await manager.discoverModels(owner.guestHash, id);
        break;
      case "add-model":
        connection = manager.addManualModel(owner.guestHash, id, {
          reference: action.reference,
          displayName: action.displayName ?? "",
          costClass: action.costClass,
          ...(action.contextWindow !== undefined ? { contextWindow: action.contextWindow } : {}),
          ...(action.maxOutputTokens !== undefined
            ? { maxOutputTokens: action.maxOutputTokens }
            : {}),
        });
        break;
      case "remove-model":
        connection = manager.removeModel(owner.guestHash, id, action.modelId);
        break;
      case "add-credential":
        connection = manager.addCredential(owner.guestHash, id, {
          label: action.label ?? "",
          secret: action.secret,
          ...(action.replaceActive !== undefined ? { replaceActive: action.replaceActive } : {}),
        });
        break;
      case "select-credential":
        connection = manager.selectCredential(owner.guestHash, id, action.credentialId);
        break;
      case "delete-credential":
        connection = manager.deleteCredential(owner.guestHash, id, action.credentialId);
        break;
    }

    return providerJson(
      { catalogue: manager.catalogue(owner.guestHash), connection },
      { setCookie },
    );
  } catch (error) {
    return providerErrorResponse(error, setCookie);
  }
}
