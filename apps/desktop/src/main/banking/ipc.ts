import { FinanceError } from "@myrith/finance-core";
import {
  BANKING_CHANNELS,
  bankingFailure,
  type BankingApi,
} from "../../shared/banking-api";
import {
  isBankingRequest,
  isBankingReply,
} from "../../shared/banking-contracts";
import { VaultError, type VaultSession } from "../../shared/vault-types";
import {
  isTrustedSender,
  type RuntimeContents,
  type RuntimeEvent,
} from "../policy";
import type { VaultController } from "../vault/controller";
export function createBankingHandlers(services: {
  controller: VaultController;
  currentContents: () => RuntimeContents | null;
  devServerUrl: string;
}) {
  const handlers: Record<
    string,
    (event: RuntimeEvent, ...args: unknown[]) => Promise<unknown>
  > = {};
  for (const kind of ["command", "query"] as const)
    handlers[BANKING_CHANNELS[kind]] = async (event, ...args) => {
      if (
        !isTrustedSender(
          event,
          services.currentContents(),
          services.devServerUrl,
        )
      )
        return bankingFailure("OPERATION_NOT_AUTHORIZED");
      if (!isBankingRequest(kind, args))
        return bankingFailure("INVALID_REQUEST");
      const p = args[0] as Parameters<BankingApi[typeof kind]>[0] & {
        session: VaultSession;
      };
      try {
        const data = await services.controller.banking(
          p.session,
          kind,
          p.input,
        );
        const result = { ok: true as const, data };
        return isBankingReply(kind, result)
          ? result
          : bankingFailure("STORAGE_UNAVAILABLE");
      } catch (error) {
        return bankingFailure(
          error instanceof FinanceError || error instanceof VaultError
            ? error.code
            : "STORAGE_UNAVAILABLE",
        );
      }
    };
  return handlers;
}
