import { expect, it, vi } from "vitest";
import { isBankingRequest } from "../../src/shared/banking-contracts";
import { createBankingBridge } from "../../src/preload/banking-bridge";
const session = { profileId: "59420bd0-c6f7-45cb-a998-3846bc39f695", epoch: 1 };
const input = {
  type: "institution.create",
  operationId: "operation-one",
  catalogId: null,
  name: "Synthetic Bank",
  country: "IN",
  category: "BANK",
};
it("accepts finite Banking commands and rejects caller scope, credentials and extra capabilities", () => {
  expect(isBankingRequest("command", [{ version: 1, session, input }])).toBe(
    true,
  );
  for (const extra of [
    { profileId: session.profileId },
    { password: "secret" },
    { verification: "SOURCE_VERIFIED" },
    { sql: "SELECT 1" },
  ])
    expect(
      isBankingRequest("command", [
        { version: 1, session, input: { ...input, ...extra } },
      ]),
    ).toBe(false);
  const accessor = Object.defineProperty({ ...input }, "name", {
    enumerable: true,
    get() {
      throw new Error("must never invoke");
    },
  });
  expect(
    isBankingRequest("command", [{ version: 1, session, input: accessor }]),
  ).toBe(false);
  expect(
    isBankingRequest("query", [
      {
        version: 1,
        session,
        input: {
          type: "overview",
          asOf: "2026-11-16",
          scope: "TRACKED",
          pageSize: 101,
          cursor: null,
        },
      },
    ]),
  ).toBe(false);
});
it("never forwards malformed input or exception text through preload", async () => {
  const invoke = vi.fn().mockRejectedValue(new Error("private path canary"));
  const bridge = createBankingBridge(invoke);
  expect(
    await bridge.command({
      session,
      input: { ...input, password: "bad" },
    } as never),
  ).toMatchObject({ ok: false, error: { code: "INVALID_REQUEST" } });
  expect(invoke).not.toHaveBeenCalled();
  const result = await bridge.command({ session, input } as never);
  expect(result).toMatchObject({
    ok: false,
    error: { code: "STORAGE_UNAVAILABLE" },
  });
  expect(JSON.stringify(result)).not.toContain("canary");
});
