import { describe, expect, it } from "vitest";
import { isPackagedDebugLaunchBlocked } from "../../src/main/debug-launch-policy";

describe("packaged debug launch policy", () => {
  it.each([
    "inspect",
    "inspect-brk",
    "inspect-port",
    "remote-debugging-port",
    "remote-debugging-pipe",
    "remote-debugging-address",
  ])("rejects a packaged launch with --%s", (blockedSwitch) => {
    expect(
      isPackagedDebugLaunchBlocked(true, (name) => name === blockedSwitch),
    ).toBe(true);
  });

  it("allows a packaged launch when all named debug switches are absent", () => {
    const checked: string[] = [];
    expect(
      isPackagedDebugLaunchBlocked(true, (name) => {
        checked.push(name);
        return false;
      }),
    ).toBe(false);
    expect(checked).toEqual([
      "inspect",
      "inspect-brk",
      "inspect-port",
      "remote-debugging-port",
      "remote-debugging-pipe",
      "remote-debugging-address",
    ]);
  });

  it("leaves unpackaged development and Playwright switches unrestricted", () => {
    let inspected = false;
    expect(
      isPackagedDebugLaunchBlocked(false, () => {
        inspected = true;
        return true;
      }),
    ).toBe(false);
    expect(inspected).toBe(false);
  });
});
