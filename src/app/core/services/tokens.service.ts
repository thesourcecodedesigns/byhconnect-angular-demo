import { Injectable, computed, inject } from '@angular/core';

import { MockStore } from '../data/mock-store';
import { TOKEN_RANGES, balanceOf, takeTokens, usableBatches } from '../data/tokens';
import { addDays, toIsoDate, today } from '../dates';
import { newId } from '../ids';
import type { Booking, TokenBatch, TokenMove, TokenRules } from '../models';
import { ActivityService } from './activity.service';

export interface Wallet {
  guestId: string;
  balance: number;
  /** Cards the guest has not scratched yet. */
  toScratch: number;
  /** The next tokens to run out. */
  next: { tokens: number; lastDay: string } | null;
}

export interface TokenLine {
  at: string;
  text: string;
  /** Below zero when tokens left the wallet. */
  tokens: number;
  bookingId: string | null;
}

const signOf: Record<TokenMove['kind'], 1 | -1> = {
  spent: -1,
  returned: 1,
  'taken-back': -1,
  removed: -1,
};

/** Tokens and scratch cards. Book Your Hour gives them and pays for what they take off. */
@Injectable({ providedIn: 'root' })
export class TokensService {
  private readonly store = inject(MockStore);
  private readonly activity = inject(ActivityService);

  readonly rules = this.store.select('tokenRules');
  readonly batches = this.store.select('tokenBatches');
  private readonly moves = this.store.select('tokenMoves');

  private readonly byGuest = computed(() => {
    const out = new Map<string, TokenBatch[]>();
    for (const b of this.batches()) {
      const list = out.get(b.guestId);
      if (list) list.push(b);
      else out.set(b.guestId, [b]);
    }
    return out;
  });
  /** Everyone who has ever had tokens. */
  readonly wallets = computed(() => [...this.byGuest().keys()].map((id) => this.wallet(id)));

  wallet(guestId: string): Wallet {
    const day = today();
    const batches = this.byGuest().get(guestId) ?? [];
    const usable = usableBatches(batches, day);
    return {
      guestId,
      balance: balanceOf(batches, day),
      toScratch: batches.filter((b) => b.card === 'new' && b.lastDay >= day).length,
      next: usable.length
        ? {
            lastDay: usable[0].lastDay,
            tokens: usable
              .filter((b) => b.lastDay === usable[0].lastDay)
              .reduce((sum, b) => sum + b.left, 0),
          }
        : null,
    };
  }

  /** How many tokens the guest can use on one order, or 0. */
  usable(guestId: string): number {
    const { on, minBalance, maxPerOrder } = this.rules();
    const { balance } = this.wallet(guestId);
    return on && balance >= minBalance ? Math.min(balance, maxPerOrder) : 0;
  }

  cards(guestId: string): TokenBatch[] {
    const day = today();
    return (this.byGuest().get(guestId) ?? []).filter((b) => b.card === 'new' && b.lastDay >= day);
  }

  /** Everything that happened to one guest's tokens, newest first. */
  history(guestId: string): TokenLine[] {
    const day = today();
    const code = new Map(
      this.store
        .select('bookings')()
        .map((b) => [b.id, b.code]),
    );
    const lines: TokenLine[] = [];
    for (const b of this.byGuest().get(guestId) ?? []) {
      if (b.card !== 'scratched') continue;
      const from = b.bookingId && code.get(b.bookingId);
      lines.push({
        at: `${b.earnedOn}T00:00:00`,
        tokens: b.tokens,
        text: from
          ? $localize`Earned with booking ${from}:from:`
          : $localize`Added by Book Your Hour`,
        bookingId: b.bookingId,
      });
      if (b.left && b.lastDay < day)
        lines.push({
          at: `${addDays(b.lastDay, 1)}T00:00:00`,
          tokens: -b.left,
          text: $localize`Ended without being used`,
          bookingId: null,
        });
    }
    for (const m of this.moves())
      if (m.guestId === guestId)
        lines.push({
          at: m.at,
          tokens: signOf[m.kind] * m.tokens,
          text: m.text,
          bookingId: m.bookingId,
        });
    return lines.sort((a, b) => b.at.localeCompare(a.at));
  }

  // What bookings do ---------------------------------------------------

  /** Gives a scratch card, once for each booking. */
  earn(b: Booking): void {
    const { on, perBooking, validDays } = this.rules();
    if (!on || this.batches().some((x) => x.bookingId === b.id)) return;
    this.addBatch(b.guestId, perBooking, validDays, 'new', b.id);
  }

  /** Takes what the guest used when booking, the oldest tokens first. */
  spend(b: Booking): void {
    if (b.price.tokens)
      this.take(b.guestId, b.price.tokens, 'spent', $localize`Used on booking ${b.code}:code:`, b);
  }

  /** A booking that did not go ahead returns its tokens and takes back the ones it earned. */
  undo(b: Booking): void {
    const spent = this.moves().find((m) => m.bookingId === b.id && m.kind === 'spent');
    if (spent && !this.moves().some((m) => m.bookingId === b.id && m.kind === 'returned')) {
      this.changeBatches((x) => {
        const part = spent.from.find((f) => f.batchId === x.id);
        return part ? { ...x, left: x.left + part.tokens } : x;
      });
      this.addMove({
        ...spent,
        kind: 'returned',
        text: $localize`Returned from booking ${b.code}:code:`,
      });
    }
    const card = this.batches().find((x) => x.bookingId === b.id);
    if (card?.card === 'new')
      this.changeBatches((x) => (x.id === card.id ? { ...x, card: 'void', left: 0 } : x));
    else if (card && !this.moves().some((m) => m.bookingId === b.id && m.kind === 'taken-back'))
      this.take(
        b.guestId,
        card.tokens,
        'taken-back',
        $localize`Taken back, because booking ${b.code}:code: did not go ahead`,
        b,
        card.id,
      );
  }

  /** Demo only: the guest scratches a card in the app. Returns the tokens on it. */
  scratch(batchId: string): number {
    const card = this.batches().find((b) => b.id === batchId);
    if (card?.card !== 'new') return 0;
    this.changeBatches((b) => (b.id === batchId ? { ...b, card: 'scratched' } : b));
    return card.tokens;
  }

  // What Book Your Hour does --------------------------------------------

  rulesProblem(r: TokenRules): string | null {
    const names: Record<keyof typeof TOKEN_RANGES, string> = {
      perBooking: $localize`tokens for each booking`,
      value: $localize`value of a token`,
      minBalance: $localize`smallest balance`,
      maxPerOrder: $localize`most tokens on one order`,
      validDays: $localize`days that tokens last`,
    };
    for (const key of Object.keys(TOKEN_RANGES) as (keyof typeof TOKEN_RANGES)[]) {
      const [min, max] = TOKEN_RANGES[key];
      if (!Number.isInteger(r[key]) || r[key] < min || r[key] > max)
        return $localize`Enter the ${names[key]}:key: as a whole number from ${min}:min: to ${max}:max:.`;
    }
    return null;
  }

  setRules(r: TokenRules): string | null {
    const problem = this.rulesProblem(r);
    if (problem) return problem;
    const old = this.rules();
    this.store.update('tokenRules', () => ({ ...r }));
    this.activity.log(
      'tokens',
      old.on !== r.on
        ? $localize`Switched tokens ${r.on ? $localize`on` : $localize`off`}:word:`
        : $localize`Changed the token rules: ${r.perBooking}:perBooking: a booking, ₹${r.value}:r: each, from ${r.minBalance}:minBalance:, up to ${r.maxPerOrder}:maxPerOrder: an order, for ${r.validDays}:validDays: days`,
    );
    return null;
  }

  /** Adds tokens, or removes some when the number is below zero. */
  adjust(guestId: string, tokens: number, reason: string): string | null {
    const most = TOKEN_RANGES.maxPerOrder[1];
    if (!Number.isInteger(tokens) || !tokens || Math.abs(tokens) > most)
      return $localize`Enter a whole number of tokens up to ${most}:most:.`;
    if (!reason.trim()) return $localize`Write a reason.`;
    const { balance } = this.wallet(guestId);
    if (-tokens > balance) return $localize`This guest has only ${balance}:balance: tokens.`;
    if (tokens > 0) this.addBatch(guestId, tokens, this.rules().validDays, 'scratched');
    else this.take(guestId, -tokens, 'removed', $localize`Removed: ${reason.trim()}:reason:`);
    const name = this.store
      .select('guests')()
      .find((g) => g.id === guestId)?.name;
    this.activity.log(
      'tokens',
      tokens > 0
        ? $localize`Added ${tokens}:tokens: tokens to ${name}:name:: ${reason.trim()}:reason:`
        : $localize`Removed ${-tokens}:tokens: tokens from ${name}:name:: ${reason.trim()}:reason:`,
    );
    return null;
  }

  /** The account is gone, and its tokens with it. */
  clear(guestId: string): void {
    this.store.update('tokenBatches', (list) => list.filter((b) => b.guestId !== guestId));
    this.store.update('tokenMoves', (list) => list.filter((m) => m.guestId !== guestId));
  }

  private addBatch(
    guestId: string,
    tokens: number,
    validDays: number,
    card: TokenBatch['card'],
    bookingId: string | null = null,
  ): void {
    const earnedOn = toIsoDate(new Date());
    this.store.update('tokenBatches', (list) => [
      ...list,
      {
        id: newId('tb'),
        guestId,
        bookingId,
        tokens,
        left: tokens,
        earnedOn,
        lastDay: addDays(earnedOn, validDays),
        card,
      },
    ]);
  }

  /** Never takes more than the guest has, so a balance cannot fall below zero. */
  private take(
    guestId: string,
    tokens: number,
    kind: TokenMove['kind'],
    text: string,
    b?: Booking,
    first?: string,
  ): void {
    const usable = usableBatches(this.byGuest().get(guestId) ?? [], today());
    const from = takeTokens(
      [...usable].sort((x, y) => Number(y.id === first) - Number(x.id === first)),
      tokens,
    );
    if (!from.length) return;
    this.changeBatches((x) => {
      const part = from.find((f) => f.batchId === x.id);
      return part ? { ...x, left: x.left - part.tokens } : x;
    });
    this.addMove({
      guestId,
      bookingId: b?.id ?? null,
      kind,
      tokens: from.reduce((sum, f) => sum + f.tokens, 0),
      text,
      from,
    });
  }

  private addMove(m: Omit<TokenMove, 'id' | 'at'>): void {
    this.store.update('tokenMoves', (list) => [
      ...list,
      { ...m, id: newId('tm'), at: new Date().toISOString() },
    ]);
  }

  private changeBatches(fn: (b: TokenBatch) => TokenBatch): void {
    this.store.update('tokenBatches', (list) => list.map(fn));
  }
}
