export type BankingErrorCode =
  | "INVALID_BANKING_RECORD"
  | "INVALID_TERMS"
  | "INVALID_REFERENCE"
  | "REVISION_CONFLICT"
  | "INVALID_TRANSITION"
  | "INVALID_LINEAGE"
  | "DUPLICATE_ID";
export class BankingError extends Error {
  constructor(readonly code: BankingErrorCode) {
    super(code);
    this.name = "BankingError";
  }
}
