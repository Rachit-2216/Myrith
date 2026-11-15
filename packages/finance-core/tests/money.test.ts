import { describe, expect, test } from 'vitest';
import fc from 'fast-check';
import Decimal from 'decimal.js';
import * as finance from '../src/index';

const { Money, Currency, getCurrency, FinanceError, Quantity, Rate, Percentage, Price,
  convertMoney, multiplyPrice, scaleMoney, allocateMoney } = finance;

const MAX = 10n ** 36n - 1n;
function rejects(action: () => unknown, code?: string): void {
  try { action(); throw new Error('Expected rejection'); }
  catch (error) {
    expect(error).toBeInstanceOf(FinanceError);
    if (code) expect((error as {code: string}).code).toBe(code);
  }
}

test('adds INR decimal amounts exactly to canonical minor units', () => {
  expect(Money.parse('INR', '100.25').add(Money.parse('INR', '50.10')).toDTO())
    .toEqual({ currency: 'INR', minor: '15035' });
});

describe('exact immutable money', () => {
  test('subtracts and compares without changing operands', () => {
    const a = Money.parse('INR', '100.25'); const b = Money.parse('INR', '50.10');
    expect(a.subtract(b).minor).toBe(5015n);
    expect(a.compare(b)).toBe(1); expect(b.compare(a)).toBe(-1); expect(a.compare(a)).toBe(0);
    expect(a.minor).toBe(10025n); expect(Object.isFrozen(a)).toBe(true);
    expect(Money.fromMinor('INR', -1n).abs().minor).toBe(1n);
    expect(Money.fromMinor('INR', 0n).isZero()).toBe(true);
    expect([-1n, 0n, 1n].map(n => Money.fromMinor('INR', n).sign())).toEqual([-1, 0, 1]);
    expect(a.equals(Money.fromMinor('INR', 10025n))).toBe(true);
    expect(a.equals(Money.fromMinor('USD', 10025n))).toBe(false);
  });
  test('provides frozen supported currency metadata and rejects unsupported codes', () => {
    expect(Object.values(Currency).map(c => [c.code, c.scale])).toEqual([
      ['INR',2],['USD',2],['EUR',2],['GBP',2],['JPY',0],['KWD',3],['BHD',3],['CHF',2],
    ]);
    expect(Object.isFrozen(Currency)).toBe(true);
    for (const code of Object.keys(Currency)) expect(Object.isFrozen(getCurrency(code))).toBe(true);
    for (const code of ['AUD', 'usd', '', null, '__proto__', 'toString']) rejects(() => getCurrency(code), 'UNSUPPORTED_CURRENCY');
  });
  test.each(['JPY','KWD','BHD','USD','CHF'] as const)('round trips scale for %s', currency => {
    const scale = getCurrency(currency).scale;
    const text = scale ? `12.${'123'.slice(0, scale)}` : '12';
    expect(Money.parse(currency, text).toDecimal()).toBe(text);
  });
  test('supports exact bounded values beyond Number and refuses overflow', () => {
    expect(Money.fromMinor('USD', MAX).minor).toBe(MAX);
    expect(Money.fromMinor('KWD', -MAX).minor).toBe(-MAX);
    expect(Money.fromMinor('USD', MAX).toDecimal()).toBe('9999999999999999999999999999999999.99');
    rejects(() => Money.fromMinor('INR', MAX+1n), 'AMOUNT_OUT_OF_RANGE');
    rejects(() => Money.fromMinor('JPY', -MAX-1n), 'AMOUNT_OUT_OF_RANGE');
    rejects(() => Money.fromMinor('JPY', MAX).add(Money.fromMinor('JPY', 1n)), 'AMOUNT_OUT_OF_RANGE');
    rejects(() => Money.fromMinor('JPY', -MAX).subtract(Money.fromMinor('JPY', 1n)), 'AMOUNT_OUT_OF_RANGE');
  });
  test('rejects currency mismatch in arithmetic and comparison', () => {
    const a = Money.parse('USD','1'); const b = Money.parse('INR','1');
    for (const action of [() => a.add(b), () => a.subtract(b), () => a.compare(b)]) rejects(action, 'CURRENCY_MISMATCH');
  });
  test.each(['', ' 1', '1 ', '+1', '.5', '1.', '01', '1e2', '0x10', 'NaN', 'Infinity', '--1', '1_000', '1,000', '1\n'])('rejects malformed decimal %j', value => {
    rejects(() => Money.parse('USD', value), 'INVALID_DECIMAL');
  });
  test('rejects numeric inputs, invalid modes, and excess scale without rounding', () => {
    rejects(() => Money.parse('USD', 0.1 as unknown as string), 'INVALID_DECIMAL');
    rejects(() => Money.parse('USD', '1.000'), 'ROUNDING_REQUIRED');
    rejects(() => Money.parse('USD', '1', 'INVALID' as never), 'INVALID_ROUNDING_MODE');
    expect(Money.parse('USD','-0.00').minor).toBe(0n);
  });
  test('rounds signed ties and directed modes exactly at currency boundary', () => {
    for (const [mode,positive,negative] of [
      ['HALF_EVEN','2','-2'],['HALF_AWAY_FROM_ZERO','3','-3'],['DOWN','2','-2'],
      ['UP','3','-3'],['FLOOR','2','-3'],['CEIL','3','-2'],
    ] as const) {
      expect(Money.parse('JPY','2.5', mode).toDecimal()).toBe(positive);
      expect(Money.parse('JPY','-2.5', mode).toDecimal()).toBe(negative);
    }
    expect(Money.parse('JPY','3.5','HALF_EVEN').minor).toBe(4n);
    expect(Money.parse('KWD','-1.2345','HALF_EVEN').minor).toBe(-1234n);
    expect(Money.parse('KWD','-1.2345','HALF_AWAY_FROM_ZERO').minor).toBe(-1235n);
  });
  test('strict immutable DTO survives serialization and persistence with canonical strings', () => {
    const dto = Money.fromMinor('USD', -MAX).toDTO();
    expect(Object.isFrozen(dto)).toBe(true);
    expect(Money.fromDTO(JSON.parse(JSON.stringify(dto))).equals(Money.fromMinor('USD',-MAX))).toBe(true);
    for (const minor of ['-0', '00', '01', '-01', '+1', '1.0', '1e2', '', 10n, 10, null]) {
      rejects(() => Money.fromDTO({currency:'USD',minor}), 'INVALID_MONEY_DTO');
    }
    for (const value of [null,[],{}, {currency:'USD',minor:'1',extra:true}, {currency:'USD',minor:'1',[Symbol('x')]:1}]) {
      rejects(() => Money.fromDTO(value), 'INVALID_MONEY_DTO');
    }
    for (const minor of ['-0','01',1,NaN,Infinity]) rejects(() => Money.fromMinor('USD',minor as string), 'INVALID_MINOR');
  });
  test('formats exact huge values in both allowed locales', () => {
    const value = Money.parse('INR','123456789012345678901234567890.12');
    expect(value.format('en-IN')).toBe('₹1,23,45,67,89,01,23,45,67,89,01,23,45,67,890.12');
    expect(value.format('en-US')).toBe('₹123,456,789,012,345,678,901,234,567,890.12');
    expect(Money.parse('USD','-0.01').format('en-US')).toBe('-$0.01');
    expect(Money.parse('JPY','1234').format('en-US')).toBe('¥1,234');
    rejects(() => value.format('de-DE' as never), 'INVALID_LOCALE');
  });
});

describe('tagged bounded decimal values and final explicit rounding', () => {
  test('keeps quantity, rate, percentage and price distinct immutable values', () => {
    const values = [Quantity.parse('2.500'), Rate.parse('-0.1250'), Percentage.parse('12.50'), Price.parse('KWD','1.23456')];
    expect(values.map(v => v.kind)).toEqual(['Quantity','Rate','Percentage','Price']);
    expect(values.map(v => v.toDecimal())).toEqual(['2.5','-0.125','12.5','1.23456']);
    for (const value of values) { expect(Object.isFrozen(value)).toBe(true); expect(value.value).toBe(value.toDecimal()); }
    expect(Price.parse('USD','1').currency).toBe('USD');
    expect(Quantity.parse('-0.000').value).toBe('0');
  });
  test('rejects unbounded, malformed and forbidden signed decimal values', () => {
    for (const parse of [Quantity.parse, Rate.parse, Percentage.parse, (v: string) => Price.parse('USD',v)]) {
      for (const value of ['1e2','0xff','NaN','Infinity','1'.repeat(37),`0.${'1'.repeat(19)}`]) rejects(() => parse(value), 'INVALID_DECIMAL');
      rejects(() => parse(1 as unknown as string), 'INVALID_DECIMAL');
      expect(parse(`${'9'.repeat(36)}.${'9'.repeat(18)}`).value).toBe(`${'9'.repeat(36)}.${'9'.repeat(18)}`);
    }
    rejects(() => Quantity.parse('-1'), 'NEGATIVE_VALUE'); rejects(() => Price.parse('USD','-1'), 'NEGATIVE_VALUE');
  });
  test('multiplies prices, scales money and converts explicit positive base-to-quote rates', () => {
    expect(multiplyPrice(Quantity.parse('3'),Price.parse('KWD','1.2345'),'HALF_EVEN').minor).toBe(3704n);
    expect(scaleMoney(Money.parse('USD','1.01'),Rate.parse('0.5'),'HALF_EVEN').minor).toBe(50n);
    expect(convertMoney(Money.parse('USD','10.01'),'USD','INR',Rate.parse('83.125'),'HALF_EVEN').toDecimal()).toBe('832.08');
    expect(convertMoney(Money.parse('KWD','-1.234'),'KWD','JPY',Rate.parse('500'),'HALF_EVEN').minor).toBe(-617n);
    rejects(() => convertMoney(Money.parse('USD','1'),'INR','USD',Rate.parse('1'),'DOWN'), 'FX_DIRECTION_MISMATCH');
    rejects(() => convertMoney(Money.parse('USD','1'),'USD','USD',Rate.parse('1'),'DOWN'), 'FX_DIRECTION_MISMATCH');
    for (const rate of [Rate.parse('0'), Rate.parse('-1'), undefined, Quantity.parse('1')]) {
      rejects(() => convertMoney(Money.parse('USD','1'),'USD','INR',rate as finance.Rate,'DOWN'), 'INVALID_RATE');
    }
    rejects(() => scaleMoney(Money.parse('USD','1'), Rate.parse('1'), undefined as never), 'INVALID_ROUNDING_MODE');
    rejects(() => multiplyPrice(Rate.parse('1') as unknown as finance.Quantity,Price.parse('USD','1'),'DOWN'), 'INVALID_VALUE_TYPE');
    expect(scaleMoney(Money.parse('USD','1'),Rate.parse('-2'),'DOWN').minor).toBe(-200n);
  });
  test('isolates configuration from global decimal.js precision changes', () => {
    const original = Decimal.precision;
    try { Decimal.set({precision:3}); expect(scaleMoney(Money.parse('USD','123456789.12'),Rate.parse('1.000000000000000001'),'HALF_EVEN').minor).toBe(12345678912n); }
    finally { Decimal.set({precision:original}); }
  });
});

describe('largest remainder allocation', () => {
  test('breaks ties by stable ID for both signs and preserves input order', () => {
    for (const sign of [1n,-1n]) {
      const result = allocateMoney(Money.fromMinor('USD',sign*5n),[{id:'b',weight:1n},{id:'a',weight:1n},{id:'c',weight:1n}]);
      expect(result.map(part => [part.id,part.amount.minor])).toEqual([['b',sign*2n],['a',sign*2n],['c',sign]]);
      expect(Object.isFrozen(result)).toBe(true); expect(Object.isFrozen(result[0])).toBe(true);
      expect(allocateMoney(Money.fromMinor('USD',sign),[{id:'b',weight:1n},{id:'a',weight:1n}]).map(x => x.amount.minor)).toEqual([0n,sign]);
    }
  });
  test('accepts zero weights and zero amount but rejects malformed allocation inputs', () => {
    expect(allocateMoney(Money.fromMinor('USD',0n),[{id:'a',weight:1n}])[0]?.amount.minor).toBe(0n);
    expect(allocateMoney(Money.fromMinor('USD',5n),[{id:'a',weight:0n},{id:'b',weight:1n}]).map(x => x.amount.minor)).toEqual([0n,5n]);
    for (const weights of [[],[{id:'a',weight:0n}],[{id:'a',weight:-1n}],[{id:'',weight:1n}],
      [{id:'a',weight:1n},{id:'a',weight:1n}],[{id:'a',weight:MAX+1n}],
      Array.from({length:101},(_,i) => ({id:String(i),weight:1n}))]) rejects(() => allocateMoney(Money.fromMinor('USD',1n),weights), 'INVALID_ALLOCATION');
  });
});

describe('independent BigInt properties', () => {
  test('parse/DTO round trip and addition/reversal across all supported scales', () => {
    fc.assert(fc.property(fc.bigInt({min:-MAX/2n,max:MAX/2n}),fc.bigInt({min:-MAX/2n,max:MAX/2n}),fc.constantFrom<finance.CurrencyCode>('INR','USD','EUR','GBP','JPY','KWD','BHD','CHF'), (a,b,currency) => {
      const money = Money.fromMinor(currency,a);
      expect(Money.parse(currency,money.toDecimal()).minor).toBe(a);
      expect(Money.fromDTO(JSON.parse(JSON.stringify(money.toDTO()))).minor).toBe(a);
      expect(money.add(Money.fromMinor(currency,b)).minor).toBe(a+b);
      expect(money.add(Money.fromMinor(currency,b)).subtract(Money.fromMinor(currency,b)).minor).toBe(a);
    }),{seed:20261115,numRuns:300});
  });
  test('half-even ties agree with an integer parity oracle for both signs', () => {
    fc.assert(fc.property(fc.bigInt({min:0n,max:10n**25n}),fc.boolean(),(whole,negative) => {
      const rounded = whole + whole%2n; const sign = negative ? -1n : 1n;
      expect(Money.parse('JPY',`${negative?'-':''}${whole}.5`,'HALF_EVEN').minor).toBe(sign*rounded);
    }),{seed:251115,numRuns:200});
  });
  test('allocation equals an independent remainder oracle and conserves signed totals', () => {
    fc.assert(fc.property(fc.bigInt({min:-MAX,max:MAX}),fc.array(fc.bigInt({min:0n,max:1000n}),{minLength:1,maxLength:20}).filter(ws => ws.some(w=>w>0n)),(amount,weights) => {
      const magnitude = amount<0n?-amount:amount; const sign = amount<0n?-1n:1n; const sum = weights.reduce((a,b)=>a+b,0n);
      const shares = weights.map((weight,i)=>({id:String(i).padStart(2,'0'),weight}));
      const expected = weights.map(w=>magnitude*w/sum);
      const priority = weights.map((w,i)=>({i,remainder:magnitude*w%sum})).sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1);
      let remaining = magnitude-expected.reduce((a,b)=>a+b,0n);
      for (const {i} of priority) { if (remaining--<=0n) break; expected[i]=expected[i]!+1n; }
      const actual = allocateMoney(Money.fromMinor('USD',amount),shares);
      expect(actual.map(x=>x.amount.minor)).toEqual(expected.map(n=>n*sign));
      expect(actual.reduce((sum,x)=>sum+x.amount.minor,0n)).toBe(amount);
    }),{seed:291115,numRuns:300});
  });
});
