import {
  CHANNELS,
  errorReply,
  isAppInfo,
  isHealth,
  isLinkTarget,
  isNull,
  isReply,
  type MyrithApi,
  type Reply,
} from "../shared/ipc-contracts";
import {createVaultBridge,type Listen} from "./vault-bridge";
import {diagnosticBridge} from "../shared/vault-diagnostics";
import {createBankingBridge} from "./banking-bridge";
import {createFinanceBridge} from "./finance-bridge";

type Invoke = (channel: string, payload: unknown) => Promise<unknown>;

/** ipcRenderer never crosses contextBridge; only these three capabilities do. */
export function createBridge(invoke: Invoke,listen?:Listen,testHooks=false): MyrithApi {
  async function request<T>(
    channel: string,
    payload: unknown,
    validate: (data: unknown) => data is T,
  ): Promise<Reply<T>> {
    try {
      const result = await invoke(channel, payload);
      if (!isReply(result, validate)) return errorReply("INTERNAL_ERROR");
      // Recreate errors from our dictionary rather than forwarding main exception text.
      return result.ok ? result : errorReply(result.error.code);
    } catch {
      return errorReply("RUNTIME_UNAVAILABLE");
    }
  }
  const app = Object.freeze({
    getInfo: (...args: unknown[]) =>
      args.length
        ? Promise.resolve(errorReply("INVALID_REQUEST"))
        : request(CHANNELS.getInfo, { protocolVersion: 1 }, isAppInfo),
    getHealth: (...args: unknown[]) =>
      args.length
        ? Promise.resolve(errorReply("INVALID_REQUEST"))
        : request(CHANNELS.getHealth, { protocolVersion: 1 }, isHealth),
  });
  const links = Object.freeze({
    open: (...args: unknown[]) =>
      args.length !== 1 || !isLinkTarget(args[0])
        ? Promise.resolve(errorReply("INVALID_REQUEST"))
        : request(
            CHANNELS.openLink,
            { protocolVersion: 1, target: args[0] },
            isNull,
          ),
  });
  return Object.freeze({ app, links, ...createVaultBridge(invoke,listen),finance:createFinanceBridge(invoke),banking:createBankingBridge(invoke),...(testHooks?{vaultDiagnostics:diagnosticBridge(invoke)}:{}) });
}
