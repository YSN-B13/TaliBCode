import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from "node:crypto";
import { AppError } from "@/lib/domain/errors";

/**
 * Credential encryption at rest.
 *
 * AES-256-GCM with a random 12-byte IV per credential. The key is read from
 * `TALIB_CREDENTIAL_KEY` (base64, 32 bytes) and never stored next to the
 * ciphertext. Local development without a key uses an ephemeral process key so
 * the prototype can run, but production refuses to start without a real key.
 *
 * The plaintext is never logged, returned in an API response or written to the
 * in-memory store. Only the ciphertext, IV, tag and a masked hint are stored.
 */

export interface EncryptedSecret {
  ciphertext: string;
  iv: string;
  tag: string;
  keyVersion: number;
}

export type CredentialKeySource = "env" | "ephemeral";

const KEY_BYTES = 32;
const IV_BYTES = 12;
const KEY_VERSION = 1;

function decodeKey(raw: string): Buffer {
  let key: Buffer;
  try {
    key = Buffer.from(raw, "base64");
  } catch {
    throw new AppError("ENCRYPTION_UNAVAILABLE", { detail: "credential key is not valid base64" });
  }
  if (key.length !== KEY_BYTES) {
    throw new AppError("ENCRYPTION_UNAVAILABLE", { detail: "credential key must be 32 bytes" });
  }
  return key;
}

export class CredentialCipher {
  constructor(
    private readonly key: Buffer,
    readonly keyVersion: number = KEY_VERSION,
  ) {
    if (key.length !== KEY_BYTES) {
      throw new AppError("ENCRYPTION_UNAVAILABLE", { detail: "credential key must be 32 bytes" });
    }
  }

  encrypt(plaintext: string, aad: string): EncryptedSecret {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(Buffer.from(aad, "utf8"));
    const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      ciphertext: ciphertext.toString("base64"),
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      keyVersion: this.keyVersion,
    };
  }

  decrypt(secret: EncryptedSecret, aad: string): string {
    if (secret.keyVersion !== this.keyVersion) {
      throw new AppError("ENCRYPTION_UNAVAILABLE", { detail: "credential key version is unavailable" });
    }
    try {
      const iv = Buffer.from(secret.iv, "base64");
      const tag = Buffer.from(secret.tag, "base64");
      if (iv.length !== IV_BYTES || tag.length !== 16) {
        throw new Error("invalid iv or tag");
      }
      const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
      decipher.setAAD(Buffer.from(aad, "utf8"));
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(secret.ciphertext, "base64")),
        decipher.final(),
      ]);
      return plaintext.toString("utf8");
    } catch {
      // Never include the ciphertext or key material in the error.
      throw new AppError("ENCRYPTION_UNAVAILABLE", { detail: "credential decryption failed" });
    }
  }
}

/** A masked hint safe to display. It never contains the whole secret. */
export function maskSecret(secret: string): string {
  const value = secret.trim();
  if (value.length === 0) return "••••";
  if (value.length <= 8) return "••••";
  return `••••${value.slice(-4)}`;
}

/** Constant-time comparison used by tests and future verification flows. */
export function secretEquals(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export interface CipherFactory {
  cipher: CredentialCipher;
  source: CredentialKeySource;
}

/**
 * Resolves the encryption key. A configured but malformed key fails closed.
 * A missing key yields an ephemeral process key so the simulator still runs;
 * the provider manager refuses credential writes when the key is ephemeral in
 * production (see `requireConfiguredKey`).
 */
export function createCredentialCipher(
  env: Record<string, string | undefined> = process.env,
): CipherFactory {
  const raw = env.TALIB_CREDENTIAL_KEY?.trim();
  if (raw) {
    return { cipher: new CredentialCipher(decodeKey(raw)), source: "env" };
  }
  return { cipher: new CredentialCipher(randomBytes(KEY_BYTES)), source: "ephemeral" };
}

/** Builds the additional authenticated data that binds a secret to its owner. */
export function credentialAad(ownerHash: string, connectionId: string, credentialId: string): string {
  return `talib.credential.v1:${ownerHash}:${connectionId}:${credentialId}`;
}
