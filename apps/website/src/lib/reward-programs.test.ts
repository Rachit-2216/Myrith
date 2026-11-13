import test from "node:test";
import assert from "node:assert/strict";
import {
  rewardCards,
  cardRedemption,
  convertedPoints,
} from "./reward-programs.ts";
import { travelRedemption } from "./demo-math.ts";
test("INFINIA preserves the established eligible travel and cashback arithmetic", () => {
  for (const points of [1000, 3000, 9000])
    assert.deepEqual(
      cardRedemption(rewardCards[0], points, 500000),
      travelRedemption(points, 500000),
    );
});
test("non-HDFC wallets retain their own currencies and transfer units", () => {
  const atlas = rewardCards[1],
    amex = rewardCards[2];
  assert.equal(atlas.currency, "EDGE Miles");
  assert.equal(
    convertedPoints(
      3000,
      atlas.routes[0].numerator,
      atlas.routes[0].denominator,
    ),
    6000,
  );
  assert.equal(amex.currency, "Membership Rewards points");
  assert.equal(
    convertedPoints(3000, amex.routes[0].numerator, amex.routes[0].denominator),
    3000,
  );
  assert.throws(() => cardRedemption(atlas, 3000, 500000));
  assert.throws(() => cardRedemption(rewardCards[0], NaN, 500000));
  assert.throws(() => cardRedemption(rewardCards[0], 3000, -1));
});
test("transfer comparisons preserve programme units and integer ratios", () => {
  assert.equal(convertedPoints(3000, 1, 1), 3000);
  assert.equal(convertedPoints(3000, 1, 2), 1500);
  assert.equal(convertedPoints(3001, 1, 2), 1500);
  assert.throws(() => convertedPoints(3000, 1, 0));
  assert.throws(() => convertedPoints(-1, 1, 1));
});
