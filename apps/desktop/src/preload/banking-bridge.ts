import {
  BANKING_CHANNELS,
  bankingFailure,
  type BankingApi,
} from "../shared/banking-api";
import { isBankingRequest, isBankingReply } from "../shared/banking-contracts";
import { exactRecord } from "../shared/vault-contracts";
export function createBankingBridge(
  invoke: (channel: string, payload: unknown) => Promise<unknown>,
): BankingApi {
  const methods: Record<string, (...args: unknown[]) => Promise<unknown>> = {};
  for (const kind of ["command", "query"] as const)
    methods[kind] = async (...args) => {
      if (args.length !== 1 || !exactRecord(args[0], ["session", "input"]))
        return bankingFailure("INVALID_REQUEST");
      const payload = { version: 1, ...args[0] };
      if (!isBankingRequest(kind, [payload]))
        return bankingFailure("INVALID_REQUEST");
      try {
        const result = await invoke(BANKING_CHANNELS[kind], payload);
        return isBankingReply(kind, result)
          ? result
          : bankingFailure("STORAGE_UNAVAILABLE");
      } catch {
        return bankingFailure("STORAGE_UNAVAILABLE");
      }
    };
  return Object.freeze(methods) as BankingApi;
}
