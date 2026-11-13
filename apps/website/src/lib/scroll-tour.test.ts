import test from "node:test";
import assert from "node:assert/strict";
import {
  sceneAtProgress,
  progressForScene,
  workspaceModules,
} from "./scroll-tour.ts";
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
test("tab destinations land inside their scroll chapter with room to continue", () => {
  for (const scene of workspaceModules) {
    const progress = progressForScene(scene);
    assert.equal(sceneAtProgress(progress), scene);
    assert.ok(progress > 0 && progress < 1);
    assert.equal(sceneAtProgress(progress + 0.01), scene);
  }
  assert.ok(
    progressForScene("Cards & Rewards") > progressForScene("Investments"),
  );
});
