import Decimal from 'decimal.js';
import { FinanceError } from './errors';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'KWD' | 'BHD' | 'CHF';
export type CurrencyMetadata = Readonly<{code: CurrencyCode; scale: 0 | 2 | 3}>;

/** Supported product subset, verified against SIX ISO 4217 List One. */
export const Currency: Readonly<Record<CurrencyCode, CurrencyMetadata>> = Object.freeze({
  INR: Object.freeze({code:'INR',scale:2}), USD: Object.freeze({code:'USD',scale:2}),
  EUR: Object.freeze({code:'EUR',scale:2}), GBP: Object.freeze({code:'GBP',scale:2}),
  JPY: Object.freeze({code:'JPY',scale:0}), KWD: Object.freeze({code:'KWD',scale:3}),
  BHD: Object.freeze({code:'BHD',scale:3}), CHF: Object.freeze({code:'CHF',scale:2}),
});

export function getCurrency(code: unknown): CurrencyMetadata {
  if (typeof code !== 'string' || !Object.hasOwn(Currency,code)) throw new FinanceError('UNSUPPORTED_CURRENCY');
  return Currency[code as CurrencyCode];
}

export type RoundingMode = 'HALF_EVEN' | 'HALF_AWAY_FROM_ZERO' | 'DOWN' | 'UP' | 'FLOOR' | 'CEIL';
const ROUNDING: Readonly<Record<RoundingMode, Decimal.Rounding>> = Object.freeze({
  HALF_EVEN: Decimal.ROUND_HALF_EVEN, HALF_AWAY_FROM_ZERO: Decimal.ROUND_HALF_UP,
  DOWN: Decimal.ROUND_DOWN, UP: Decimal.ROUND_UP, FLOOR: Decimal.ROUND_FLOOR, CEIL: Decimal.ROUND_CEIL,
});
// Importing this package never mutates Decimal's global settings.
const ExactDecimal = Decimal.clone({precision:100, rounding:Decimal.ROUND_HALF_EVEN, toExpNeg:-1000, toExpPos:1000});
export const MAX_MONEY_MINOR = 10n ** 36n - 1n;
const DECIMAL_INPUT = /^-?(?:0|[1-9][0-9]{0,35})(?:\.[0-9]{1,18})?$/;
const MINOR_INPUT = /^(?:0|-?[1-9][0-9]{0,35})$/;

function decimalInput(value: string): Decimal {
  if (typeof value !== 'string' || !DECIMAL_INPUT.test(value)) throw new FinanceError('INVALID_DECIMAL');
  return new ExactDecimal(value);
}

function roundingValue(mode: RoundingMode): Decimal.Rounding {
  if (typeof mode !== 'string' || !Object.hasOwn(ROUNDING,mode)) throw new FinanceError('INVALID_ROUNDING_MODE');
  return ROUNDING[mode];
}

function finalMoney(currency: CurrencyCode, value: Decimal, mode: RoundingMode): Money {
  const scale = getCurrency(currency).scale;
  const rounded = value.toDecimalPlaces(scale, roundingValue(mode));
  return Money.fromMinor(currency, BigInt(rounded.times(new ExactDecimal(10).pow(scale)).toFixed(0)));
}

export type MoneyDTO = Readonly<{currency: CurrencyCode; minor: string}>;

export class Money {
  private constructor(readonly currency: CurrencyCode, readonly minor: bigint) { Object.freeze(this); }

  static fromMinor(currency: CurrencyCode, minor: bigint | string): Money {
    getCurrency(currency);
    if (typeof minor !== 'bigint' && (typeof minor !== 'string' || !MINOR_INPUT.test(minor))) throw new FinanceError('INVALID_MINOR');
    const exact = typeof minor === 'bigint' ? minor : BigInt(minor);
    if (exact > MAX_MONEY_MINOR || exact < -MAX_MONEY_MINOR) throw new FinanceError('AMOUNT_OUT_OF_RANGE');
    return new Money(currency,exact);
  }

  static parse(currency: CurrencyCode, value: string, rounding?: RoundingMode): Money {
    const scale = getCurrency(currency).scale;
    const exact = decimalInput(value);
    if (rounding !== undefined) return finalMoney(currency,exact,rounding);
    if ((value.split('.')[1]?.length ?? 0) > scale) throw new FinanceError('ROUNDING_REQUIRED');
    return Money.fromMinor(currency,BigInt(exact.times(new ExactDecimal(10).pow(scale)).toFixed(0)));
  }

  static fromDTO(value: unknown): Money {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new FinanceError('INVALID_MONEY_DTO');
    const prototype: unknown = Object.getPrototypeOf(value);
    const fields = Object.getOwnPropertyDescriptors(value);
    if ((prototype !== Object.prototype && prototype !== null) || Reflect.ownKeys(value).length !== 2 ||
        !Object.hasOwn(fields,'currency') || !Object.hasOwn(fields,'minor') ||
        !Object.hasOwn(fields.currency!,'value') || !Object.hasOwn(fields.minor!,'value')) throw new FinanceError('INVALID_MONEY_DTO');
    const currency: unknown = fields.currency!.value;
    const minor: unknown = fields.minor!.value;
    if (typeof minor !== 'string' || !MINOR_INPUT.test(minor)) throw new FinanceError('INVALID_MONEY_DTO');
    return Money.fromMinor(getCurrency(currency).code,minor);
  }

  private matching(other: Money): void {
    if (!(other instanceof Money)) throw new FinanceError('INVALID_VALUE_TYPE');
    if (this.currency !== other.currency) throw new FinanceError('CURRENCY_MISMATCH');
  }
  add(other: Money): Money { this.matching(other); return Money.fromMinor(this.currency,this.minor+other.minor); }
  subtract(other: Money): Money { this.matching(other); return Money.fromMinor(this.currency,this.minor-other.minor); }
  compare(other: Money): -1 | 0 | 1 { this.matching(other); return this.minor<other.minor?-1:this.minor>other.minor?1:0; }
  abs(): Money { return Money.fromMinor(this.currency,this.minor<0n?-this.minor:this.minor); }
  equals(other: Money): boolean { return other instanceof Money && this.currency===other.currency && this.minor===other.minor; }
  isZero(): boolean { return this.minor===0n; }
  sign(): -1 | 0 | 1 { return this.minor<0n?-1:this.minor>0n?1:0; }
  toDTO(): MoneyDTO { return Object.freeze({currency:this.currency,minor:this.minor.toString()}); }
  toDecimal(): string {
    const scale = getCurrency(this.currency).scale;
    const digits = (this.minor<0n?-this.minor:this.minor).toString().padStart(scale+1,'0');
    return `${this.minor<0n?'-':''}${scale ? `${digits.slice(0,-scale)}.${digits.slice(-scale)}` : digits}`;
  }
  format(locale: 'en-IN' | 'en-US' = 'en-IN'): string {
    if (locale !== 'en-IN' && locale !== 'en-US') throw new FinanceError('INVALID_LOCALE');
    const scale = getCurrency(this.currency).scale;
    const [whole,fraction] = this.abs().toDecimal().split('.');
    const grouped = new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(BigInt(whole!));
    const template = new Intl.NumberFormat(locale,{style:'currency',currency:this.currency,minimumFractionDigits:scale,maximumFractionDigits:scale})
      .formatToParts(this.minor<0n?-1n:1n);
    let emittedInteger = false;
    return template.map(part => {
      if (part.type === 'group') return '';
      if (part.type === 'integer') { if (emittedInteger) return ''; emittedInteger = true; return grouped; }
      return part.type==='fraction'?fraction!:part.value;
    }).join('');
  }
}

function canonicalValue(value: string, nonnegative: boolean): string {
  const decimal = decimalInput(value);
  if (nonnegative && decimal.isNegative() && !decimal.isZero()) throw new FinanceError('NEGATIVE_VALUE');
  return decimal.isZero()?'0':decimal.toFixed();
}

export class Quantity {
  readonly kind = 'Quantity';
  private constructor(readonly value: string) { Object.freeze(this); }
  static parse(value: string): Quantity { return new Quantity(canonicalValue(value,true)); }
  toDecimal(): string { return this.value; }
}
export class Rate {
  readonly kind = 'Rate';
  private constructor(readonly value: string) { Object.freeze(this); }
  static parse(value: string): Rate { return new Rate(canonicalValue(value,false)); }
  toDecimal(): string { return this.value; }
}
export class Percentage {
  readonly kind = 'Percentage';
  private constructor(readonly value: string) { Object.freeze(this); }
  /** Percentage points: 12.5 represents 12.5%, not the fraction 0.125. */
  static parse(value: string): Percentage { return new Percentage(canonicalValue(value,false)); }
  toDecimal(): string { return this.value; }
}
export class Price {
  readonly kind = 'Price';
  private constructor(readonly currency: CurrencyCode, readonly value: string) { Object.freeze(this); }
  static parse(currency: CurrencyCode, value: string): Price { getCurrency(currency); return new Price(currency,canonicalValue(value,true)); }
  toDecimal(): string { return this.value; }
}

/** Rate is quote major units per one base major unit; never infer/invert direction. */
export function convertMoney(amount: Money, base: CurrencyCode, quote: CurrencyCode, rate: Rate, rounding: RoundingMode): Money {
  getCurrency(base); getCurrency(quote);
  if (!(amount instanceof Money)) throw new FinanceError('INVALID_VALUE_TYPE');
  if (amount.currency !== base || base===quote) throw new FinanceError('FX_DIRECTION_MISMATCH');
  if (!(rate instanceof Rate) || new ExactDecimal(rate.value).lte(0)) throw new FinanceError('INVALID_RATE');
  return finalMoney(quote,new ExactDecimal(amount.toDecimal()).times(rate.value),rounding);
}

export function multiplyPrice(quantity: Quantity, price: Price, rounding: RoundingMode): Money {
  if (!(quantity instanceof Quantity) || !(price instanceof Price)) throw new FinanceError('INVALID_VALUE_TYPE');
  return finalMoney(price.currency,new ExactDecimal(quantity.value).times(price.value),rounding);
}

export function scaleMoney(amount: Money, rate: Rate, rounding: RoundingMode): Money {
  if (!(amount instanceof Money) || !(rate instanceof Rate)) throw new FinanceError('INVALID_VALUE_TYPE');
  return finalMoney(amount.currency,new ExactDecimal(amount.toDecimal()).times(rate.value),rounding);
}

export type AllocationWeight = Readonly<{id:string; weight:bigint}>;
export type MoneyAllocation = Readonly<{id:string; amount:Money}>;

/** Largest remainder on magnitudes; negative allocation is the exact signed mirror. */
export function allocateMoney(amount: Money, weights: readonly AllocationWeight[]): readonly MoneyAllocation[] {
  if (!(amount instanceof Money)) throw new FinanceError('INVALID_VALUE_TYPE');
  if (!Array.isArray(weights) || weights.length<1 || weights.length>100) throw new FinanceError('INVALID_ALLOCATION');
  const seen = new Set<string>();
  let totalWeight = 0n;
  for (const entry of weights) {
    if (entry === null || typeof entry !== 'object' || typeof entry.id !== 'string' || entry.id.length<1 || entry.id.length>128 ||
        seen.has(entry.id) || typeof entry.weight !== 'bigint' || entry.weight<0n || entry.weight>MAX_MONEY_MINOR) throw new FinanceError('INVALID_ALLOCATION');
    seen.add(entry.id); totalWeight+=entry.weight;
  }
  if (totalWeight===0n) throw new FinanceError('INVALID_ALLOCATION');
  const magnitude = amount.minor<0n?-amount.minor:amount.minor;
  const entries = weights.map(({id,weight})=>({id,minor:magnitude*weight/totalWeight,remainder:magnitude*weight%totalWeight}));
  let remaining = magnitude-entries.reduce((sum,entry)=>sum+entry.minor,0n);
  const ordered = [...entries].sort((a,b)=>a.remainder===b.remainder?(a.id<b.id?-1:a.id>b.id?1:0):a.remainder>b.remainder?-1:1);
  for (const entry of ordered) { if (remaining===0n) break; entry.minor++; remaining--; }
  return Object.freeze(entries.map(entry=>Object.freeze({id:entry.id,amount:Money.fromMinor(amount.currency,amount.minor<0n?-entry.minor:entry.minor)})));
}
