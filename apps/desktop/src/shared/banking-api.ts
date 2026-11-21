import type {
  BankingCommand,
  BankingQuery,
  EntityReference,
} from "@myrith/banking";
import type { BankingView } from "./banking-view";
import { financeFailure, type FinanceReply } from "./finance-api";
import type { VaultSession } from "./vault-types";
export const BANKING_CHANNELS = Object.freeze({
  command: "myrith:banking:command",
  query: "myrith:banking:query",
});
export const DEMO_BANKING_PROFILE = "e3d2f7a0-6b41-4f08-9ae1-8ac34fda7e62";
export type BankingApi = Readonly<{
  command: (request: {
    session: VaultSession;
    input: BankingCommand;
  }) => Promise<FinanceReply<EntityReference>>;
  query: (request: {
    session: VaultSession;
    input: BankingQuery;
  }) => Promise<FinanceReply<BankingView>>;
}>;
export { financeFailure as bankingFailure };
