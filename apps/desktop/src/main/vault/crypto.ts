import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { hashRaw } from "@node-rs/argon2";

type Purpose = "key" | "backup";
type ErrorCode = "INVALID_PASSPHRASE" | "INVALID_FORMAT" | "UNLOCK_FAILED";

export type EncryptedEnvelope = {
  format: "myrith-keywrap" | "myrith-backup";
  version: 1;
  kdf: {
    name: "argon2id";
    version: 1;
    memoryCost: 65536;
    timeCost: 3;
    parallelism: 1;
    salt: string;
  };
  nonce: string;
  tag: string;
  ciphertext: string;
};

export class VaultCryptoError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(code === "INVALID_PASSPHRASE"
      ? "Passphrase does not meet length requirements."
      : code === "INVALID_FORMAT"
        ? "Invalid vault data format."
        : "Unable to unlock vault data.");
    this.name = "VaultCryptoError";
    this.code = code;
  }
}

const MAX_PLAINTEXT_BYTES = 64 * 1024 * 1024;
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const ENVELOPE_FIELDS = ["format", "version", "kdf", "nonce", "tag", "ciphertext"];
const KDF_FIELDS = ["name", "version", "memoryCost", "timeCost", "parallelism", "salt"];

function invalidFormat(): never {
  throw new VaultCryptoError("INVALID_FORMAT");
}

function validPassphrase(value: unknown, minimumLength: number): value is string {
  // Bound allocation before counting code points: one code point occupies at most two UTF-16 units.
  if (typeof value !== "string" || value.length > 2048) return false;
  const length = Array.from(value).length;
  return length >= minimumLength && length <= 1024 && Buffer.byteLength(value, "utf8") <= 4096;
}

/** Creation accepts any characters and preserves the exact supplied Unicode sequence. */
export function validateNewPassphrase(value: unknown): boolean {
  return validPassphrase(value, 12);
}

function formatFor(purpose: Purpose): EncryptedEnvelope["format"] {
  if (purpose === "key") return "myrith-keywrap";
  if (purpose === "backup") return "myrith-backup";
  return invalidFormat();
}

function validateContext(context: string): void {
  if (typeof context !== "string" || !/^[\x20-\x7e]{1,128}$/.test(context)) invalidFormat();
}

/** Snapshot only plain data properties, excluding accessors and additional/symbol fields. */
function strictRecord(value: unknown, fields: string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return invalidFormat();
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return invalidFormat();
  const keys = Reflect.ownKeys(value);
  if (keys.length !== fields.length || keys.some((key) => typeof key !== "string" || !fields.includes(key))) {
    return invalidFormat();
  }
  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const field of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(value, field);
    if (!descriptor || !("value" in descriptor)) return invalidFormat();
    result[field] = descriptor.value;
  }
  return result;
}

/** Validate lengths and canonical padding without allocating a decoded ciphertext copy. */
function canonicalBase64(value: unknown, minimumBytes: number, maximumBytes: number): string {
  if (typeof value !== "string" || value.length > Math.ceil(maximumBytes / 3) * 4
      || value.length % 4 !== 0) return invalidFormat();
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  const dataLength = value.length - padding;
  const decodedLength = (value.length / 4) * 3 - padding;
  if (decodedLength < minimumBytes || decodedLength > maximumBytes
      || !/^[A-Za-z0-9+/]*$/.test(value.slice(0, dataLength))) return invalidFormat();
  if (padding) {
    const finalSextet = BASE64_ALPHABET.indexOf(value.charAt(dataLength - 1));
    if (finalSextet < 0 || finalSextet % (padding === 2 ? 16 : 4) !== 0) return invalidFormat();
  }
  return value;
}

/** Inspect untrusted persisted metadata before allocating ciphertext or running the KDF. */
export function inspectEnvelope(value: unknown, purpose: Purpose): EncryptedEnvelope {
  try {
    const expectedFormat = formatFor(purpose);
    const envelope = strictRecord(value, ENVELOPE_FIELDS);
    const kdf = strictRecord(envelope.kdf, KDF_FIELDS);
    if (envelope.format !== expectedFormat || envelope.version !== 1 || kdf.name !== "argon2id"
        || kdf.version !== 1 || kdf.memoryCost !== 65536 || kdf.timeCost !== 3 || kdf.parallelism !== 1) {
      return invalidFormat();
    }
    const ciphertext = canonicalBase64(envelope.ciphertext, purpose === "key" ? 32 : 0,
      purpose === "key" ? 32 : MAX_PLAINTEXT_BYTES);
    return {
      format: expectedFormat,
      version: 1,
      kdf: {
        name: "argon2id", version: 1, memoryCost: 65536, timeCost: 3, parallelism: 1,
        salt: canonicalBase64(kdf.salt, 16, 16),
      },
      nonce: canonicalBase64(envelope.nonce, 12, 12),
      tag: canonicalBase64(envelope.tag, 16, 16),
      ciphertext,
    };
  } catch {
    // Never expose arbitrary exceptions originating from hostile objects/proxies.
    return invalidFormat();
  }
}

async function deriveKey(passphrase: string, salt: Buffer): Promise<Buffer> {
  const password = Buffer.from(passphrase, "utf8");
  try {
    return await hashRaw(password, {
      algorithm: 2, version: 1, salt, memoryCost: 65536, timeCost: 3, parallelism: 1, outputLen: 32,
    });
  } finally {
    password.fill(0);
  }
}

function authenticatedHeader(envelope: Omit<EncryptedEnvelope, "tag" | "ciphertext">, context: string): Buffer {
  // The complete public header (excluding ciphertext and its resulting tag) is serialized in fixed order.
  return Buffer.from(JSON.stringify({
    format: envelope.format,
    version: envelope.version,
    kdf: {
      name: envelope.kdf.name,
      version: envelope.kdf.version,
      memoryCost: envelope.kdf.memoryCost,
      timeCost: envelope.kdf.timeCost,
      parallelism: envelope.kdf.parallelism,
      salt: envelope.kdf.salt,
    },
    nonce: envelope.nonce,
    context,
  }), "utf8");
}

export async function seal(plaintext: Buffer, passphrase: string, purpose: Purpose, context: string): Promise<EncryptedEnvelope> {
  const format = formatFor(purpose);
  validateContext(context);
  if (!Buffer.isBuffer(plaintext) || plaintext.length > MAX_PLAINTEXT_BYTES
      || (purpose === "key" && plaintext.length !== 32)) invalidFormat();
  if (!validateNewPassphrase(passphrase)) throw new VaultCryptoError("INVALID_PASSPHRASE");
  const salt = randomBytes(16);
  const nonce = randomBytes(12);
  const header = {
    format,
    version: 1 as const,
    kdf: {
      name: "argon2id" as const, version: 1 as const, memoryCost: 65536 as const,
      timeCost: 3 as const, parallelism: 1 as const, salt: salt.toString("base64"),
    },
    nonce: nonce.toString("base64"),
  };
  let key: Buffer | undefined;
  try {
    key = await deriveKey(passphrase, salt);
    const cipher = createCipheriv("aes-256-gcm", key, nonce, { authTagLength: 16 });
    cipher.setAAD(authenticatedHeader(header, context));
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    return { ...header, tag: cipher.getAuthTag().toString("base64"), ciphertext: ciphertext.toString("base64") };
  } catch {
    throw new VaultCryptoError("UNLOCK_FAILED");
  } finally {
    key?.fill(0);
  }
}

export async function open(value: unknown, passphrase: string, purpose: Purpose, context: string): Promise<Buffer> {
  const envelope = inspectEnvelope(value, purpose);
  validateContext(context);
  if (!validPassphrase(passphrase, 1)) throw new VaultCryptoError("UNLOCK_FAILED");
  let key: Buffer | undefined;
  let partialPlaintext: Buffer | undefined;
  let finalPlaintext: Buffer | undefined;
  try {
    key = await deriveKey(passphrase, Buffer.from(envelope.kdf.salt, "base64"));
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(envelope.nonce, "base64"), { authTagLength: 16 });
    decipher.setAAD(authenticatedHeader(envelope, context));
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
    partialPlaintext = decipher.update(Buffer.from(envelope.ciphertext, "base64"));
    finalPlaintext = decipher.final();
    // The caller owns only this copy; intermediate plaintext is wiped even when authentication fails.
    return Buffer.concat([partialPlaintext, finalPlaintext]);
  } catch {
    throw new VaultCryptoError("UNLOCK_FAILED");
  } finally {
    key?.fill(0);
    partialPlaintext?.fill(0);
    finalPlaintext?.fill(0);
  }
}
