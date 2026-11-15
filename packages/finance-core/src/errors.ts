/** Stable codes and static messages. Never place financial input in an error message. */
export const FINANCE_ERROR_MESSAGES = Object.freeze({
  UNSUPPORTED_CURRENCY: 'Unsupported currency.',
  INVALID_DECIMAL: 'Invalid decimal value.',
  INVALID_MINOR: 'Invalid minor-unit value.',
  INVALID_MONEY_DTO: 'Invalid money record.',
  AMOUNT_OUT_OF_RANGE: 'Money amount is out of range.',
  CURRENCY_MISMATCH: 'Currencies do not match.',
  ROUNDING_REQUIRED: 'An explicit rounding mode is required.',
  INVALID_ROUNDING_MODE: 'Invalid rounding mode.',
  INVALID_LOCALE: 'Unsupported display locale.',
  NEGATIVE_VALUE: 'Value must be nonnegative.',
  INVALID_VALUE_TYPE: 'Invalid financial value type.',
  INVALID_RATE: 'Invalid conversion rate.',
  FX_DIRECTION_MISMATCH: 'Conversion direction does not match the amount.',
  INVALID_ALLOCATION: 'Invalid allocation weights.',
  INVALID_RECORD: 'Invalid financial record.',
  INVALID_ID: 'Invalid financial identifier.',
  INVALID_DATE: 'Invalid financial date.',
  INVALID_INSTANT: 'Invalid UTC instant.',
  INVALID_TEXT: 'Invalid financial text.',
  INVALID_ENUM: 'Invalid financial classification.',
  PROFILE_MISMATCH: 'Profiles do not match.',
  REFERENCE_MISMATCH: 'Financial reference does not match.',
  INVALID_TRANSITION: 'Invalid financial lifecycle transition.',
  INVALID_OWNERSHIP: 'Invalid ownership relationship.',
  DUPLICATE_ID: 'Duplicate financial identifier.',
  INVALID_SOURCE: 'Invalid source evidence.',
  CLASSIFICATION_MISMATCH: 'Financial data classification does not match.',
  MISSING_FX_RATE: 'A verified conversion rate is required.',
  STALE_EVIDENCE: 'Financial evidence is stale.',
  INVALID_POLICY: 'Invalid financial selection policy.',
  UNBALANCED_JOURNAL: 'Journal postings do not balance per currency.',
  DUPLICATE_SOURCE: 'Source identity is already linked to a different record.',
  INCOMPLETE_EVENT: 'Event needs settlement or component review before posting.',
  REFUND_REVIEW_REQUIRED: 'Refund exceeds the linked purchase and needs review.',
});

export type FinanceErrorCode = keyof typeof FINANCE_ERROR_MESSAGES;

export class FinanceError extends Error {
  readonly code: FinanceErrorCode;
  constructor(code: FinanceErrorCode) {
    super(FINANCE_ERROR_MESSAGES[code]);
    this.name = 'FinanceError';
    this.code = code;
    Object.freeze(this);
  }
}
