export type DataClassification = "PUBLIC" | "SYNTHETIC" | "PRIVATE_SUMMARY" | "PRIVATE_FINANCIAL" | "RESTRICTED";
export type EgressPurpose = "research" | "update" | "broker" | "ai" | "local-model";
export type ClassifiedDatum = Readonly<{ classification: DataClassification }>;
const data = new WeakMap<ClassifiedDatum, string>();
/** Classification is assigned inside trusted services, not accepted over IPC. */
export function classifyRecord(classification: DataClassification, value: string): ClassifiedDatum {
  const datum = Object.freeze({ classification }); data.set(datum, value); return datum;
}
export type EgressRequest = { purpose: EgressPurpose; recipient: string; destination: string; datum: ClassifiedDatum };
type PublicGrant = Readonly<{ purpose: "research" | "update"; recipient: string; destination: string }>;
/** No grant is currently configured. Future public-only transports must receive
 * an exact reviewed destination; private/AI/local-model grants do not exist. */
export class EgressPolicy {
  constructor(private readonly audit: (event: "EGRESS_DENIED") => void,
    private readonly transport: (destination: string, content: string) => Promise<void>,
    private readonly publicGrants: readonly PublicGrant[] = []) {}
  async send(request: EgressRequest): Promise<void> {
    let destination: URL | undefined;
    try { destination = new URL(request.destination); } catch { /* deny below */ }
    const grant = this.publicGrants.find(g => g.purpose === request.purpose && g.recipient === request.recipient && g.destination === request.destination);
    if (!["research","update"].includes(request.purpose) || !destination || destination.protocol !== "https:" || destination.username || destination.password || destination.hash ||
      request.datum.classification !== "PUBLIC" || !data.has(request.datum) || !grant) {
      this.audit("EGRESS_DENIED"); throw new Error("NETWORK_POLICY_DENIED");
    }
    await this.transport(request.destination, data.get(request.datum)!);
  }
}
