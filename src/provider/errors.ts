export class ProviderError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
  }
}

export function truncateErrorBody(text: string, maxLen = 500): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen)}…[truncated]`;
}

export function assertSafeModelName(
  model: string,
  options: { allowSlash?: boolean } = {},
): void {
  const { allowSlash = true } = options;
  if (!model || !model.trim() || model.length > 200) {
    throw new Error("Invalid model name: must be a non-empty string up to 200 characters");
  }
  if (/[\u0000-\u001f\u007f\s\\?#]/.test(model) || model.includes("..")) {
    throw new Error("Invalid model name: contains disallowed characters");
  }
  if (!allowSlash && !/^[A-Za-z0-9._-]+$/.test(model)) {
    throw new Error("Invalid model name: only letters, digits, '.', '_', and '-' are allowed");
  }
}
