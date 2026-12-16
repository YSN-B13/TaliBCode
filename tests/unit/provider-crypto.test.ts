import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/domain/errors";
import {
  CredentialCipher,
  createCredentialCipher,
  credentialAad,
  maskSecret,
  secretEquals,
} from "@/lib/providers/crypto";

const KEY = Buffer.alloc(32, 9);
const OTHER_KEY = Buffer.alloc(32, 4);
const AAD = credentialAad("owner-a", "pc-1", "cred-1");

describe("credential encryption", () => {
  it("encrypts and decrypts a secret with AES-256-GCM and authenticated context", () => {
    const cipher = new CredentialCipher(KEY);
    const plaintext = "sk-super-secret-value-123456";
    const encrypted = cipher.encrypt(plaintext, AAD);
    expect(encrypted.ciphertext).not.toContain(plaintext);
    expect(Buffer.from(encrypted.ciphertext, "base64").toString("utf8")).not.toContain(
      plaintext,
    );
    expect(encrypted.iv.length).toBeGreaterThan(0);
    expect(cipher.decrypt(encrypted, AAD)).toBe(plaintext);
  });

  it("uses a fresh IV for every encryption", () => {
    const cipher = new CredentialCipher(KEY);
    const first = cipher.encrypt("same-secret", AAD);
    const second = cipher.encrypt("same-secret", AAD);
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it("rejects the wrong owner, connection or credential context", () => {
    const cipher = new CredentialCipher(KEY);
    const encrypted = cipher.encrypt("secret-value", AAD);
    for (const wrong of [
      credentialAad("owner-b", "pc-1", "cred-1"),
      credentialAad("owner-a", "pc-2", "cred-1"),
      credentialAad("owner-a", "pc-1", "cred-2"),
    ]) {
      expect(() => cipher.decrypt(encrypted, wrong)).toThrow(AppError);
    }
  });

  it("rejects a tampered ciphertext, IV or tag", () => {
    const cipher = new CredentialCipher(KEY);
    const encrypted = cipher.encrypt("secret-value", AAD);

    const flip = (value: string): string => {
      const bytes = Buffer.from(value, "base64");
      bytes[0] ^= 0xff;
      return bytes.toString("base64");
    };

    for (const field of ["ciphertext", "iv", "tag"] as const) {
      expect(() => cipher.decrypt({ ...encrypted, [field]: flip(encrypted[field]) }, AAD)).toThrow(
        AppError,
      );
    }
  });

  it("rejects a different key and an unknown key version", () => {
    const encrypted = new CredentialCipher(KEY).encrypt("secret-value", AAD);
    expect(() => new CredentialCipher(OTHER_KEY).decrypt(encrypted, AAD)).toThrow(AppError);
    expect(() =>
      new CredentialCipher(KEY, 2).decrypt({ ...encrypted, keyVersion: 1 }, AAD),
    ).toThrow(AppError);
  });

  it("requires a 32-byte key", () => {
    expect(() => new CredentialCipher(Buffer.alloc(16, 1))).toThrow(AppError);
  });

  it("masks secrets without revealing them", () => {
    expect(maskSecret("sk-1234567890abcdef")).toBe("••••cdef");
    expect(maskSecret("sk-1234567890abcdef")).not.toContain("123456");
    expect(maskSecret("short")).toBe("••••");
    expect(maskSecret("")).toBe("••••");
  });

  it("compares secrets without leaking length in the result", () => {
    expect(secretEquals("same", "same")).toBe(true);
    expect(secretEquals("same", "diff")).toBe(false);
    expect(secretEquals("same", "same-but-longer")).toBe(false);
  });

  it("uses an environment key when configured and an ephemeral key otherwise", () => {
    const envKey = Buffer.alloc(32, 3).toString("base64");
    const fromEnv = createCredentialCipher({ TALIB_CREDENTIAL_KEY: envKey });
    expect(fromEnv.source).toBe("env");
    const encrypted = fromEnv.cipher.encrypt("secret-value", AAD);
    const second = createCredentialCipher({ TALIB_CREDENTIAL_KEY: envKey });
    expect(second.cipher.decrypt(encrypted, AAD)).toBe("secret-value");

    const ephemeral = createCredentialCipher({});
    expect(ephemeral.source).toBe("ephemeral");
    const other = createCredentialCipher({});
    const ephemeralSecret = ephemeral.cipher.encrypt("secret-value", AAD);
    expect(() => other.cipher.decrypt(ephemeralSecret, AAD)).toThrow(AppError);
  });

  it("fails closed on a malformed configured key", () => {
    for (const bad of ["not-base64!!", Buffer.alloc(16, 1).toString("base64"), "abc"]) {
      expect(() => createCredentialCipher({ TALIB_CREDENTIAL_KEY: bad })).toThrow(AppError);
    }
  });
});
