import type { TokenBatch, TokenRules } from '../models';

/** The rules of the guest app, until the super admin changes them. */
export const defaultTokenRules = (): TokenRules => ({
  on: true,
  perBooking: 10,
  value: 1,
  minBalance: 100,
  maxPerOrder: 100,
  validDays: 365,
});

/** The smallest and largest value of each number in the rules. */
export const TOKEN_RANGES: Record<Exclude<keyof TokenRules, 'on'>, [number, number]> = {
  perBooking: [1, 1000],
  value: [1, 10],
  minBalance: [1, 10_000],
  maxPerOrder: [1, 10_000],
  validDays: [30, 1825],
};

/** Tokens that can still be used, the first to run out at the front. */
export const usableBatches = (batches: TokenBatch[], day: string): TokenBatch[] =>
  batches
    .filter((b) => b.card === 'scratched' && b.left > 0 && b.lastDay >= day)
    .sort((a, b) => a.lastDay.localeCompare(b.lastDay));

export const balanceOf = (batches: TokenBatch[], day: string): number =>
  usableBatches(batches, day).reduce((sum, b) => sum + b.left, 0);

/** Takes tokens from the batches that run out first. */
export const takeTokens = (
  batches: TokenBatch[],
  tokens: number,
): { batchId: string; tokens: number }[] => {
  const out: { batchId: string; tokens: number }[] = [];
  let need = tokens;
  for (const b of batches) {
    if (!need) break;
    const part = Math.min(need, b.left);
    if (part) out.push({ batchId: b.id, tokens: part });
    need -= part;
  }
  return out;
};
