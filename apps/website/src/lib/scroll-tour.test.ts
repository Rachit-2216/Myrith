import test from "node:test";
import assert from "node:assert/strict";
import { sceneAtProgress, workspaceModules } from "./scroll-tour.ts";
test("scroll tour advances through all six modules and reverses", () => {
  const stops = [0, 0.2, 0.36, 0.55, 0.72, 1];
  assert.deepEqual(stops.map(sceneAtProgress), [...workspaceModules]);
  assert.deepEqual(
    [...stops].reverse().map(sceneAtProgress),
    [...workspaceModules].reverse(),
  );
  assert.equal(sceneAtProgress(-1), "Home");
  assert.equal(sceneAtProgress(2), "Trips & Goals");
  assert.equal(sceneAtProgress(NaN), "Home");
});
