import type { BankingCommand } from "@myrith/banking";
import { Money } from "@myrith/finance-core";
import { labelText, moneyText } from "./format";
type Lookups = {
  account: (id: string) => string;
  owner: (id: string) => string;
  institution: (id: string) => string;
};
/** Review the validated command, never dormant defaults from other forms. */
export function reviewRows(
  command: BankingCommand,
  lookup?: Lookups,
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  const enums = new Set([
    "status",
    "product",
    "regulatory",
    "source",
    "balanceType",
    "kind",
    "extent",
    "availability",
    "overlap",
    "frequency",
    "rateType",
    "payout",
    "compounding",
    "renewal",
    "withdrawal",
    "partialWithdrawal",
    "fundingRelationship",
    "category",
    "role",
    "visibility",
  ]);
  function visit(value: Record<string, unknown>, prefix = "") {
    for (const [key, v] of Object.entries(value)) {
      if (
        [
          "type",
          "operationId",
          "expectedRevision",
          "catalogId",
          "accountId",
        ].includes(key)
      )
        continue;
      const label = prefix + labelText(key.replace(/([A-Z])/g, " $1"));
      if (key === "supersedesId") {
        if (v !== null)
          rows.push({
            label: "Correction",
            value: "Replaces an earlier observation; history is retained",
          });
        continue;
      }
      if (key === "institutionId" && typeof v === "string") {
        rows.push({
          label: "Institution",
          value: lookup?.institution(v) ?? "Selected local institution",
        });
        continue;
      }
      if (
        [
          "fundingAccountId",
          "payoutAccountId",
          "destinationAccountId",
        ].includes(key)
      ) {
        rows.push({
          label: label.replace(" id", ""),
          value:
            typeof v === "string"
              ? (lookup?.account(v) ?? "Recorded local account")
              : "Not recorded",
        });
        continue;
      }
      if (key === "ownerId") {
        rows.push({
          label: "Owner",
          value:
            typeof v === "string"
              ? (lookup?.owner(v) ?? "Selected owner")
              : "Not assigned",
        });
        continue;
      }
      if (key === "eventId") {
        if (v !== null)
          rows.push({
            label: "Financial event",
            value: "Linked existing event",
          });
        continue;
      }
      if (key === "ownership" && Array.isArray(v)) {
        rows.push({
          label: "Ownership",
          value: v.length
            ? v
                .map(
                  (o: {
                    ownerId: string;
                    share: string | null;
                    role: string;
                  }) =>
                    `${lookup?.owner(o.ownerId) ?? "Selected owner"} · ${o.share ?? "unknown"} share · ${labelText(o.role)}`,
                )
                .join("; ")
            : "Not recorded; no share is assumed",
        });
        continue;
      }
      if (v && typeof v === "object" && !Array.isArray(v)) {
        if ("currency" in v && "minor" in v) {
          rows.push({ label, value: moneyText(Money.fromDTO(v).toDTO()) });
          continue;
        }
        visit(
          v as Record<string, unknown>,
          key === "initialBalance"
            ? "Initial balance · "
            : key === "fdTerms" || key === "rdTerms" || key === "terms"
              ? "Deposit · "
              : label + " · ",
        );
        continue;
      }
      if (v === null) {
        if (
          ![
            "note",
            "notes",
            "nickname",
            "branch",
            "ifsc",
            "maskedReference",
          ].includes(key)
        )
          rows.push({ label, value: "Not recorded" });
        continue;
      }
      rows.push({
        label,
        value:
          typeof v === "boolean"
            ? v
              ? "Yes"
              : "No"
            : enums.has(key)
              ? labelText(String(v))
              : String(v),
      });
    }
  }
  visit(command);
  return rows;
}
