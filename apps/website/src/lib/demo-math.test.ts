import test from "node:test";
import assert from "node:assert/strict";
import {
  allocation,
  transferPoints,
  trip,
  hypotheticalValue,
  canDownload,
} from "./demo-math.ts";
test("fictional transfers calculate units, reject invalid inputs", () => {
  assert.equal(transferPoints(3000, 2, 1), 6000);
  assert.equal(transferPoints(3000, 1, 1), 3000);
  assert.throws(() => transferPoints(-1, 2, 1));
  assert.throws(() => transferPoints(3000, 1, 0));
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
