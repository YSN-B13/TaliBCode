import { CredentialCipher, type CipherFactory } from "@/lib/providers/crypto";
import type { EndpointPolicy } from "@/lib/providers/endpoint";
import type { ProviderManagerOptions } from "@/lib/providers/service";
import { ProviderManager } from "@/lib/providers/service";
import { MemoryProviderRepository } from "@/lib/providers/store";

export const TEST_KEY = Buffer.alloc(32, 7);

export function testCipherFactory(): CipherFactory {
  return { cipher: new CredentialCipher(TEST_KEY), source: "env" };
}

export function createTestManager(
  overrides: Partial<ProviderManagerOptions> & { startAt?: number } = {},
) {
  const { startAt = 1_000, ...rest } = overrides;
  let now = startAt;
  const clock = { now: () => now };
  const repository = new MemoryProviderRepository();
  let counter = 0;
  const randomId = () => (++counter).toString(16).padStart(16, "0");
  const endpointPolicy: EndpointPolicy = { allowLocal: false, allowHttp: false };
  const manager = new ProviderManager({
    clock,
    connections: repository.connections,
    credentials: repository.credentials,
    configs: repository.configs,
    cipherFactory: testCipherFactory(),
    endpointPolicy,
    randomId,
    ...rest,
  });
  return {
    manager,
    repository,
    clock,
    advance(ms: number) {
      now += ms;
    },
  };
}
