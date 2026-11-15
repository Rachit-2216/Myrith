import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  inspectEnvelope,
  open,
  seal,
  validateNewPassphrase,
  VaultCryptoError,
  type EncryptedEnvelope,
} from "../../src/main/vault/crypto";

const passphrase = "correct horse battery staple";
const context = "e7c66481-f102-4b64-b877-7435bac7ba49";
const copy = (value: EncryptedEnvelope) => JSON.parse(JSON.stringify(value)) as EncryptedEnvelope;
const flip = (value: string) => {
  const bytes = Buffer.from(value, "base64");
  bytes.writeUInt8(bytes.readUInt8(0) ^ 1, 0);
  return bytes.toString("base64");
};

describe("vault crypto", () => {
  let wrapped: EncryptedEnvelope;
  const key = randomBytes(32);
  beforeAll(async () => { wrapped = await seal(key, passphrase, "key", context); });

  it("validates creation passphrases by length without composition or normalization", () => {
    for (const value of [null, 12, "", "a".repeat(11), "a".repeat(1025)]) {
      expect(validateNewPassphrase(value)).toBe(false);
    }
    for (const value of ["a".repeat(12), " ".repeat(12), "é".repeat(12), "a".repeat(1024), "😀".repeat(512)]) {
      expect(validateNewPassphrase(value)).toBe(true);
    }
  });

  it("counts Unicode code points while enforcing the UTF-8 byte limit", async () => {
    expect(validateNewPassphrase("😀".repeat(6))).toBe(false);
    expect(validateNewPassphrase("😀".repeat(12))).toBe(true);
    expect(Buffer.byteLength("😀".repeat(1024), "utf8")).toBe(4096);
    expect(validateNewPassphrase("😀".repeat(1024))).toBe(true);
    expect(validateNewPassphrase("😀".repeat(1025))).toBe(false);
    await expect(seal(key, "😀".repeat(6), "key", context)).rejects.toMatchObject({ code: "INVALID_PASSPHRASE" });
    const maximum = await seal(key, "😀".repeat(1024), "key", context);
    await expect(open(maximum, "😀".repeat(1024), "key", context)).resolves.toEqual(key);
    await expect(open(maximum, "😀".repeat(1025), "key", context)).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
  });

  it("wraps and unwraps exactly the caller's key without changing it", async () => {
    const original = Buffer.from(key);
    const result = await open(wrapped, passphrase, "key", context);
    expect(result).toEqual(original);
    expect(key).toEqual(original);
    expect(result).not.toBe(key);
    expect(wrapped).toMatchObject({ format: "myrith-keywrap", version: 1,
      kdf: { name: "argon2id", version: 1, memoryCost: 65536, timeCost: 3, parallelism: 1 } });
    expect(JSON.stringify(wrapped)).not.toContain(passphrase);
    expect(Buffer.from(wrapped.kdf.salt, "base64")).toHaveLength(16);
    expect(Buffer.from(wrapped.nonce, "base64")).toHaveLength(12);
    expect(Buffer.from(wrapped.tag, "base64")).toHaveLength(16);
    expect(Buffer.from(wrapped.ciphertext, "base64")).toHaveLength(32);
  });

  it("uses new salt, nonce, and ciphertext for every seal", async () => {
    const second = await seal(key, passphrase, "key", context);
    expect(second.kdf.salt).not.toBe(wrapped.kdf.salt);
    expect(second.nonce).not.toBe(wrapped.nonce);
    expect(second.ciphertext).not.toBe(wrapped.ciphertext);
  });

  it("returns a safe uniform error for wrong passphrases, including short plausible ones", async () => {
    for (const password of ["wrong password", "x"]) {
      await expect(open(wrapped, password, "key", context)).rejects.toMatchObject({
        name: "VaultCryptoError", code: "UNLOCK_FAILED", message: "Unable to unlock vault data.",
      });
    }
  });

  it("authenticates the tag, ciphertext, nonce, salt, and context", async () => {
    for (const field of ["tag", "ciphertext", "nonce"] as const) {
      const tampered = copy(wrapped);
      tampered[field] = flip(tampered[field]);
      await expect(open(tampered, passphrase, "key", context)).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
    }
    const changedSalt = copy(wrapped);
    changedSalt.kdf.salt = flip(changedSalt.kdf.salt);
    await expect(open(changedSalt, passphrase, "key", context)).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
    await expect(open(wrapped, passphrase, "key", "another-profile")).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
  });

  it("keeps composed and decomposed Unicode passphrases distinct", async () => {
    const unicode = await seal(Buffer.from("snapshot"), "é".repeat(12), "backup", "portable-vault-backup");
    await expect(open(unicode, "é".repeat(12), "backup", "portable-vault-backup")).resolves.toEqual(Buffer.from("snapshot"));
    await expect(open(unicode, "e\u0301".repeat(12), "backup", "portable-vault-backup")).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
  });

  it("supports empty backup snapshots and authenticates purpose", async () => {
    const backup = await seal(Buffer.alloc(0), passphrase, "backup", "portable-vault-backup");
    await expect(open(backup, passphrase, "backup", "portable-vault-backup")).resolves.toEqual(Buffer.alloc(0));
    expect(() => inspectEnvelope(wrapped, "backup")).toThrow(VaultCryptoError);
    const retyped = { ...wrapped, format: "myrith-backup" };
    await expect(open(retyped, passphrase, "backup", context)).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
  });

  it("rejects invalid inputs and size limits before encryption", async () => {
    for (const length of [0, 31, 33]) {
      await expect(seal(Buffer.alloc(length), passphrase, "key", context)).rejects.toMatchObject({ code: "INVALID_FORMAT" });
    }
    await expect(seal(Buffer.alloc(64 * 1024 * 1024 + 1), passphrase, "backup", context)).rejects.toMatchObject({ code: "INVALID_FORMAT" });
    await expect(seal(key, "short", "key", context)).rejects.toMatchObject({ code: "INVALID_PASSPHRASE" });
    for (const value of ["", "a".repeat(129), "é", "line\nbreak"]) {
      await expect(seal(key, passphrase, "key", value)).rejects.toMatchObject({ code: "INVALID_FORMAT" });
    }
    for (const value of ["", "x".repeat(1025)]) {
      await expect(open(wrapped, value, "key", context)).rejects.toMatchObject({ code: "UNLOCK_FAILED" });
    }
  });

  it("rejects unsupported versions and KDF resource limits before decryption", async () => {
    const changes = [
      { ...wrapped, version: 2 },
      ...["name", "version", "memoryCost", "timeCost", "parallelism"].map((field) => ({
        ...wrapped, kdf: { ...wrapped.kdf, [field]: field === "name" ? "scrypt" : 999999999 },
      })),
    ];
    for (const value of changes) {
      expect(() => inspectEnvelope(value, "key")).toThrow(expect.objectContaining({ code: "INVALID_FORMAT" }));
      await expect(open(value, passphrase, "key", context)).rejects.toMatchObject({ code: "INVALID_FORMAT" });
    }
  });

  it("strictly validates envelope fields and canonical bounded Base64", () => {
    const cases: unknown[] = [null, [], {}, { ...wrapped, extra: true },
      { ...wrapped, kdf: { ...wrapped.kdf, extra: true } },
      { ...wrapped, format: "other" },
      { ...wrapped, nonce: wrapped.nonce + "\n" },
      { ...wrapped, tag: wrapped.tag.replace(/=+$/, "") },
      { ...wrapped, ciphertext: "A".repeat(44) },
      { ...wrapped, ciphertext: "" },
      { ...wrapped, kdf: { ...wrapped.kdf, salt: "AAAAAAAAAAAAAAAAAAAAAB==" } },
      { ...wrapped, tag: "AAAAAAAAAAAAAAAAAAAAAB==" },
      { ...wrapped, ciphertext: "A".repeat(Math.ceil((64 * 1024 * 1024) / 3) * 4 + 4) },
    ];
    const withGetter = { ...wrapped };
    Object.defineProperty(withGetter, "nonce", { enumerable: true, get() { throw new Error("must not read getter"); } });
    cases.push(withGetter);
    for (const value of cases) {
      expect(() => inspectEnvelope(value, "key")).toThrow(expect.objectContaining({ code: "INVALID_FORMAT" }));
    }
    const inspected = inspectEnvelope(wrapped, "key");
    expect(inspected).toEqual(wrapped);
    expect(inspected).not.toBe(wrapped);
    expect(inspected.kdf).not.toBe(wrapped.kdf);
  });
});
