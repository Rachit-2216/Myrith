import test from "node:test";
import assert from "node:assert/strict";
import {
  allocation,
  transferPoints,
  trip,
  hypotheticalValue,
  canDownload,
  balances,
  monthlySpend,
  travelRedemption,
} from "./demo-math.ts";
test("fictional transfers calculate units, reject invalid inputs", () => {
  assert.equal(transferPoints(3000, 2, 1), 6000);
  assert.equal(transferPoints(3000, 1, 1), 3000);
  assert.throws(() => transferPoints(-1, 2, 1));
  assert.throws(() => transferPoints(3000, 1, 0));
});
test("balances, exclusions and redemption caps reconcile", () => {
  assert.equal(
    balances.banking +
      balances.investments +
      balances.other -
      balances.liabilities,
    2480000,
  );
  assert.equal(monthlySpend, 42850);
  assert.deepEqual(travelRedemption(3000, 500000), {
    usedPoints: 3000,
    remainingPoints: 0,
    valuePaise: 300000,
    payablePaise: 200000,
    cashbackPaise: 90000,
    cashbackEligible: true,
  });
  assert.deepEqual(travelRedemption(9000, 500000), {
    usedPoints: 3500,
    remainingPoints: 5500,
    valuePaise: 350000,
    payablePaise: 150000,
    cashbackPaise: 270000,
    cashbackEligible: true,
  });
  assert.equal(travelRedemption(1000, 10001).usedPoints, 70);
  assert.equal(travelRedemption(1000, 500000).cashbackEligible, false);
  assert.equal(travelRedemption(100000, 500000).cashbackPaise, 1500000);
  assert.throws(() => travelRedemption(NaN, 500000));
  assert.throws(() => travelRedemption(3000.5, 500000));
  assert.throws(() => travelRedemption(150001, 500000));
  assert.throws(() => travelRedemption(1000, -1));
});
test("synthetic portfolio shares and values reconcile", () => {
  assert.equal(
    allocation.reduce((s, a) => s + a.percent, 0),
    100,
  );
  assert.equal(
    allocation.reduce((s, a) => s + a.value, 0),
    1640000,
  );
});
test("trip paid and unpaid commitment remain distinct", () => {
  assert.equal(trip.budget - trip.paid, 215000);
  assert.equal(trip.budget - trip.paid - trip.committed, 175000);
});
test("hypothetical example has explicit bounded inputs", () => {
  assert.equal(hypotheticalValue(100000, 0, 10), 100000);
  assert.equal(hypotheticalValue(100000, 0.08, 10), 215892);
  assert.throws(() => hypotheticalValue(100000, 0.08, 100));
});
test("no available download without verified version and actual release asset", () => {
  assert.equal(
    canDownload({
      available: false,
      verified: false,
      version: null,
      assets: [],
    }),
    false,
  );
  assert.equal(
    canDownload({
      available: true,
      verified: false,
      version: "1",
      assets: [{ url: "https://example.com/fake.exe" }],
    }),
    false,
  );
});
