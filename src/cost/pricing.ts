export interface ModelPrice {
  inputPerMillionUSD: number;
  outputPerMillionUSD: number;
}

// keys look like "groq/openai/gpt-oss-120b" (provider name + "/" + model)
export type PricingTable = Record<string, ModelPrice>;

export function priceKey(provider: string, model: string): string {
  return `${provider}/${model}`;
}

export function calculateCost(
  price: ModelPrice,
  inputTokens: number,
  outputTokens: number,
): number {
  return (
    (inputTokens * price.inputPerMillionUSD +
      outputTokens * price.outputPerMillionUSD) /
    1_000_000
  );
}