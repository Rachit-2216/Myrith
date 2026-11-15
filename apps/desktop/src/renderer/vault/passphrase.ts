export function validatePassphrase(value: string): string {
  const length = Array.from(value).length;
  if (length < 12 || length > 1024 || new TextEncoder().encode(value).length > 4096)
    return "Use 12 to 1024 characters (at most 4096 UTF-8 bytes). Spaces and Unicode are welcome.";
  return "";
}
