import { useState } from "react";
import { reviewRows } from "./review";
import { Money, type CurrencyCode, type Ownership } from "@myrith/finance-core";
import {
  BANKING_PRODUCTS,
  REGULATORY_CLASSES,
  validateBankingCommand,
  type Institution,
  type BankingCommand,
  type FdTerms,
  type RdTerms,
} from "@myrith/banking";
import type {
  BankingAccountView,
  BankingView,
} from "../../shared/banking-view";
import {
  Button,
  Checkbox,
  DateInput,
  Dialog,
  Select,
  TextInput,
} from "../components/ui";
import { businessToday, labelText, majorText } from "./format";
export type EditorMode =
  | "institutionEdit"
  | "institution"
  | "owner"
  | "account"
  | "edit"
  | "balance"
  | "fd"
  | "rd"
  | "contribution"
  | "restriction"
  | "allocation"
  | "lifecycle"
  | "ownership";
type Draft = Record<string, string>;
type Field = {
  key: string;
  label: string;
  options?: readonly string[];
  date?: boolean;
  hint?: string;
};
const nullable = (value: string | undefined) => value?.trim() || null;
const baseFields: Field[] = [
  { key: "label", label: "Account name" },
  { key: "nickname", label: "Nickname (optional)" },
  {
    key: "maskedReference",
    label: "Masked account reference (optional)",
    hint: "Use a masked suffix such as ••••1234. Never enter a complete account number.",
  },
  { key: "branch", label: "Branch (optional)" },
  { key: "ifsc", label: "IFSC (optional)" },
  { key: "openedDate", label: "Opened on (optional)", date: true },
  { key: "freshnessDays", label: "Balance freshness in days" },
  { key: "displayOrder", label: "Display order" },
];
const observationFields: Field[] = [
  { key: "observedDate", label: "Observed on", date: true },
  {
    key: "source",
    label: "Where did you read this?",
    options: ["USER_ENTRY", "BANK_APP", "BANK_DOCUMENT"],
  },
];
const depositFields: Field[] = [
  {
    key: "maturityDate",
    label: "Contractual maturity date (optional)",
    date: true,
  },
  {
    key: "annualRate",
    label: "Contractual annual rate % (optional)",
    hint: "Recorded terms only; MYRITH does not estimate returns.",
  },
  { key: "maturityAmount", label: "Contractual maturity amount (optional)" },
  { key: "accruedInterest", label: "Confirmed accrued interest (optional)" },
  {
    key: "fundingRelationship",
    label: "Relationship to the funding account balance",
    options: ["UNKNOWN", "SEPARATE", "INCLUDED_IN_FUNDING"],
  },
  {
    key: "withdrawalNotes",
    label: "Withdrawal and penalty conditions (optional)",
  },
];
const fdFields: Field[] = [
  { key: "principal", label: "Recorded principal" },
  { key: "contractOpenedDate", label: "Deposit opened on", date: true },
  {
    key: "rateType",
    label: "Rate type",
    options: ["UNKNOWN", "FIXED", "FLOATING"],
  },
  {
    key: "payout",
    label: "Interest payout",
    options: [
      "UNKNOWN",
      "CUMULATIVE",
      "MONTHLY",
      "QUARTERLY",
      "MATURITY",
      "OTHER",
    ],
  },
  {
    key: "compounding",
    label: "Compounding",
    options: [
      "UNKNOWN",
      "NONE",
      "MONTHLY",
      "QUARTERLY",
      "HALF_YEARLY",
      "ANNUAL",
      "OTHER",
    ],
  },
  {
    key: "renewal",
    label: "Auto renewal instruction",
    options: ["UNKNOWN", "YES", "NO"],
  },
  {
    key: "withdrawal",
    label: "Premature withdrawal",
    options: ["UNKNOWN", "ALLOWED_CONDITIONAL", "NON_CALLABLE"],
  },
  {
    key: "partialWithdrawal",
    label: "Partial withdrawal",
    options: ["UNKNOWN", "YES", "NO"],
  },
];
const rdFields: Field[] = [
  { key: "installment", label: "Contractual installment" },
  { key: "startDate", label: "First due date", date: true },
  {
    key: "frequency",
    label: "Frequency",
    options: ["MONTHLY", "QUARTERLY", "WEEKLY"],
  },
  {
    key: "installmentCount",
    label: "Number of installments",
    hint: "A schedule does not establish that any installment was paid.",
  },
];
function initial(mode: EditorMode, account?: BankingAccountView): Draft {
  const draft: Draft = {
    label: account?.account.label ?? "",
    institutionId: account?.metadata.institutionId ?? "",
    product: account?.metadata.product ?? "SAVINGS",
    regulatory: account?.metadata.regulatory ?? "UNSPECIFIED",
    currency: account?.account.currency ?? "INR",
    nickname: account?.metadata.nickname ?? "",
    maskedReference: account?.metadata.maskedReference ?? "",
    branch: account?.metadata.branch ?? "",
    ifsc: account?.metadata.ifsc ?? "",
    openedDate: account?.metadata.openedDate ?? "",
    freshnessDays: String(account?.metadata.freshnessDays ?? 30),
    displayOrder: String(account?.metadata.displayOrder ?? 0),
    observedDate: businessToday(),
    source: "USER_ENTRY",
    balanceType: "CURRENT_REPORTED",
    amount: "",
    supersedesId: "",
    country: "IN",
    category: "BANK",
    kind: mode === "owner" ? "PERSON" : "HOLD",
    extent: "AMOUNT",
    availability: "UNKNOWN",
    overlap: "UNKNOWN",
    effectiveDate: businessToday(),
    releaseDate: "",
    dueDate: businessToday(),
    paidDate: businessToday(),
    contributionStatus: "PAID",
    frequency: "MONTHLY",
    installmentCount: "12",
    startDate: businessToday(),
    contractOpenedDate: businessToday(),
    fundingRelationship: "UNKNOWN",
    rateType: "UNKNOWN",
    payout: "UNKNOWN",
    compounding: "UNKNOWN",
    renewal: "UNKNOWN",
    withdrawal: "UNKNOWN",
    partialWithdrawal: "UNKNOWN",
    fundingAccountId: "",
    payoutAccountId: "",
    depositStatus: "ACTIVE",
    lifecycleStatus: "MATURED",
    destinationAccountId: "",
    eventId: "",
    notes: "",
    purpose: "",
    ownerId: "",
    catalogId: "",
  };
  const terms = account?.fd ?? account?.rd;
  if (terms) {
    for (const [key, value] of Object.entries(terms)) {
      if (typeof value === "string") draft[key] = value;
      else if (value === null) draft[key] = "";
    }
    draft.maturityAmount = majorText(terms.maturityAmount);
    draft.accruedInterest = majorText(terms.accruedInterest);
    draft.depositStatus = terms.status;
  }
  if (account?.fd) {
    draft.principal = majorText(account.fd.principal);
    draft.contractOpenedDate = account.fd.openedDate;
  }
  if (account?.rd) {
    draft.installment = majorText(account.rd.installment);
    draft.installmentCount = String(account.rd.installmentCount);
  }
  return draft;
}
const titles: Record<EditorMode, string> = {
  institutionEdit: "Edit institution",
  institution: "Add institution",
  owner: "Add owner",
  account: "Add bank account",
  edit: "Edit account details",
  balance: "Record a balance",
  fd: "Edit fixed deposit terms",
  rd: "Edit recurring deposit terms",
  contribution: "Record an installment observation",
  restriction: "Record a restriction",
  allocation: "Set money aside",
  lifecycle: "Record deposit outcome",
  ownership: "Edit ownership",
};
export function BankingEditor({
  mode,
  view,
  account,
  institution,
  onClose,
  onSave,
}: {
  mode: EditorMode;
  view: BankingView;
  account?: BankingAccountView;
  institution?: Institution;
  onClose: () => void;
  onSave: (command: BankingCommand) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<Draft>(() => ({
    ...initial(mode, account),
    ...(institution
      ? {
          label: institution.name,
          country: institution.country,
          category: institution.category,
          catalogId: institution.catalogId ?? "",
        }
      : {}),
  }));
  const [owners, setOwners] = useState<
    {
      ownerId: string;
      share: string;
      role: Ownership["role"];
      visibility: Ownership["visibility"];
    }[]
  >(
    () =>
      account?.ownership.map((o) => ({
        ownerId: o.ownerId,
        share: o.share ?? "",
        role: o.role,
        visibility: o.visibility,
      })) ?? [],
  );
  const [hidden, setHidden] = useState(account?.metadata.hidden ?? false),
    [favorite, setFavorite] = useState(account?.metadata.favorite ?? false);
  const [review, setReview] = useState<BankingCommand | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [ack, setAck] = useState(false);
  const update = (key: string, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setReview(null);
  };
  const amount = (key: string) =>
    Money.parse(draft.currency as CurrencyCode, draft[key] ?? "").toDTO();
  const maybeAmount = (key: string) =>
    nullable(draft[key]) ? amount(key) : null;
  const fields = (items: readonly Field[]) =>
    items.map((f) => (
      <div key={f.key}>
        {f.options ? (
          <label className="banking-select-label">
            <span>{f.label}</span>
            <Select
              label={f.label}
              value={draft[f.key] ?? f.options[0]!}
              onChange={(v) => update(f.key, v)}
              options={f.options.map((value) => ({
                value,
                label: labelText(value),
              }))}
            />
            {f.hint && <small>{f.hint}</small>}
          </label>
        ) : f.date ? (
          <DateInput
            label={f.label}
            value={draft[f.key] ?? ""}
            onChange={(e) => update(f.key, e.target.value)}
            {...(f.hint ? { description: f.hint } : {})}
          />
        ) : (
          <TextInput
            label={f.label}
            value={draft[f.key] ?? ""}
            onChange={(e) => update(f.key, e.target.value)}
            {...(f.hint ? { description: f.hint } : {})}
            maxLength={
              f.key === "notes" || f.key === "withdrawalNotes" ? 1024 : 160
            }
          />
        )}
      </div>
    ));
  const accountSelect = (key: string, label: string) => (
    <label className="banking-select-label">
      <span>{label}</span>
      <Select
        label={label}
        value={draft[key] ?? ""}
        onChange={(v) => update(key, v)}
        options={[
          { value: "", label: "Not recorded" },
          ...view.accounts
            .filter((a) => a.account.id !== account?.account.id)
            .map((a) => ({ value: a.account.id, label: a.account.label })),
        ]}
      />
    </label>
  );
  const terms = (): FdTerms | RdTerms => {
    const common = {
      maturityDate: nullable(draft.maturityDate),
      annualRate: nullable(draft.annualRate),
      maturityAmount: maybeAmount("maturityAmount"),
      accruedInterest: maybeAmount("accruedInterest"),
      fundingAccountId: nullable(draft.fundingAccountId),
      fundingRelationship: draft.fundingRelationship,
      withdrawalNotes: nullable(draft.withdrawalNotes),
      status: draft.depositStatus,
    };
    return (
      draft.product === "FIXED_DEPOSIT"
        ? {
            ...common,
            principal: amount("principal"),
            openedDate: draft.contractOpenedDate,
            rateType: draft.rateType,
            payout: draft.payout,
            compounding: draft.compounding,
            renewal: draft.renewal,
            withdrawal: draft.withdrawal,
            partialWithdrawal: draft.partialWithdrawal,
            payoutAccountId: nullable(draft.payoutAccountId),
          }
        : {
            ...common,
            installment: amount("installment"),
            startDate: draft.startDate,
            frequency: draft.frequency,
            installmentCount: Number(draft.installmentCount),
          }
    ) as FdTerms | RdTerms;
  };
  function build(): BankingCommand {
    const operationId = crypto.randomUUID(),
      accountId = account?.account.id,
      expectedRevision = account?.metadata.revision;
    const observation = {
      observedDate: draft.observedDate,
      source: draft.source,
      note: nullable(draft.note),
    };
    const ownership = owners.map((o) => ({ ...o, share: nullable(o.share) }));
    const metadata = {
      regulatory: draft.regulatory,
      label: draft.label,
      nickname: nullable(draft.nickname),
      maskedReference: nullable(draft.maskedReference),
      branch: nullable(draft.branch),
      ifsc: nullable(draft.ifsc),
      openedDate: nullable(draft.openedDate),
      hidden,
      favorite,
      displayOrder: Number(draft.displayOrder),
      freshnessDays: Number(draft.freshnessDays),
    };
    let value: unknown;
    switch (mode) {
      case "institutionEdit":
        value = {
          type: "institution.update",
          operationId,
          institutionId: institution?.id,
          expectedRevision: institution?.revision,
          catalogId: institution?.catalogId ?? null,
          name: draft.label,
          country: draft.country,
          category: draft.category,
          status: institution?.status ?? "ACTIVE",
        };
        break;
      case "institution":
        value = {
          type: "institution.create",
          operationId,
          catalogId: nullable(draft.catalogId),
          name: draft.label,
          country: draft.country,
          category: draft.category,
        };
        break;
      case "owner":
        value = {
          type: "owner.create",
          operationId,
          label: draft.label,
          kind: draft.kind,
        };
        break;
      case "account":
        value = {
          type: "account.create",
          operationId,
          ...metadata,
          institutionId: draft.institutionId,
          product: draft.product,
          currency: draft.currency,
          ownership,
          initialBalance: nullable(draft.amount)
            ? {
                balanceType: draft.balanceType,
                amount: amount("amount"),
                ...observation,
              }
            : null,
          fdTerms: draft.product === "FIXED_DEPOSIT" ? terms() : null,
          rdTerms: draft.product === "RECURRING_DEPOSIT" ? terms() : null,
        };
        break;
      case "edit":
        value = {
          type: "account.update",
          operationId,
          accountId,
          expectedRevision,
          ...metadata,
        };
        break;
      case "balance":
        value = {
          type: "balance.record",
          operationId,
          accountId,
          balanceType: draft.balanceType,
          amount: maybeAmount("amount"),
          ...observation,
          supersedesId: nullable(draft.supersedesId),
        };
        break;
      case "fd":
      case "rd":
        value = {
          type: mode === "fd" ? "fd.terms" : "rd.terms",
          operationId,
          accountId,
          expectedRevision:
            mode === "fd"
              ? (account?.fd?.revision ?? 0)
              : (account?.rd?.revision ?? 0),
          terms: terms(),
          observedDate: draft.observedDate,
          source: draft.source,
        };
        break;
      case "contribution":
        value = {
          type: "contribution.record",
          operationId,
          accountId,
          dueDate: draft.dueDate,
          paidDate: nullable(draft.paidDate),
          amount: maybeAmount("amount"),
          status: draft.contributionStatus,
          supersedesId: nullable(draft.supersedesId),
          source: draft.source,
        };
        break;
      case "restriction":
        value = {
          type: "restriction.record",
          operationId,
          accountId,
          kind: draft.kind,
          extent: draft.extent,
          amount: maybeAmount("amount"),
          availability: draft.availability,
          overlap: draft.overlap,
          effectiveDate: draft.effectiveDate,
          releaseDate: nullable(draft.releaseDate),
          source: draft.source,
        };
        break;
      case "allocation":
        value = {
          type: "allocation.create",
          operationId,
          accountId,
          ownerId: nullable(draft.ownerId),
          purpose: draft.purpose,
          amount: amount("amount"),
          effectiveDate: draft.effectiveDate,
        };
        break;
      case "ownership":
        value = {
          type: "ownership.replace",
          operationId,
          accountId,
          expectedRevision,
          ownership,
        };
        break;
      case "lifecycle":
        value = {
          type: "deposit.lifecycle",
          operationId,
          accountId,
          expectedRevision: account?.fd?.revision ?? account?.rd?.revision ?? 0,
          status: draft.lifecycleStatus,
          observedDate: draft.observedDate,
          source: draft.source,
          payout: maybeAmount("amount"),
          destinationAccountId: nullable(draft.destinationAccountId),
          eventId: nullable(draft.eventId),
          notes: draft.notes,
        };
        break;
    }
    return validateBankingCommand(value);
  }
  const duplicate =
    mode === "account" &&
    !!nullable(draft.maskedReference) &&
    view.accounts.some(
      (a) =>
        a.metadata.institutionId === draft.institutionId &&
        a.metadata.maskedReference === draft.maskedReference,
    );
  async function submit() {
    setError("");
    try {
      if (!review) {
        if (duplicate && !ack) {
          setError(
            "Review the possible duplicate and acknowledge before continuing.",
          );
          return;
        }
        setReview(build());
        return;
      }
      setBusy(true);
      if (await onSave(review)) onClose();
      else
        setError(
          "The change could not be saved. Check the current record and try again.",
        );
    } catch {
      setError(
        "Check the entered amounts, dates, references and required fields. No changes were saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  const isAccount = mode === "account" || mode === "edit";
  const isTerms =
    mode === "fd" ||
    mode === "rd" ||
    (mode === "account" &&
      ["FIXED_DEPOSIT", "RECURRING_DEPOSIT"].includes(draft.product!));
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
      title={titles[mode]}
      description="Saved in this local workspace. Bank-app or document entries remain user-recorded evidence."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className="banking-editor"
      >
        {review ? (
          <>
            <div className="banking-review">
              <p className="eyebrow">Review before saving</p>
              <h3>{draft.label || account?.account.label || titles[mode]}</h3>
              <dl>
                {reviewRows(review, {
                  account: (id) =>
                    view.accounts.find((a) => a.account.id === id)?.account
                      .label ?? "Recorded local account",
                  owner: (id) =>
                    view.owners.find((o) => o.id === id)?.label ??
                    "Selected owner",
                  institution: (id) =>
                    view.institutions.find((i) => i.id === id)?.name ??
                    "Selected institution",
                }).map((row, index) => (
                  <div key={index}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
              <p>No money is moved by recording this information.</p>
            </div>
            <Button type="button" onClick={() => setReview(null)}>
              Back to edit
            </Button>
          </>
        ) : (
          <>
            {(mode === "institution" ||
              mode === "institutionEdit" ||
              mode === "owner") &&
              fields([
                {
                  key: "label",
                  label: mode === "owner" ? "Owner name" : "Institution name",
                },
                ...(mode !== "owner"
                  ? [
                      { key: "country", label: "Country code" },
                      {
                        key: "category",
                        label: "Institution category",
                        options: ["BANK", "COOPERATIVE", "OTHER"],
                      },
                    ]
                  : [
                      {
                        key: "kind",
                        label: "Owner type",
                        options: ["PERSON", "ORGANIZATION"],
                      },
                    ]),
              ])}
            {isAccount && (
              <>
                <label className="banking-select-label">
                  <span>Institution</span>
                  <Select
                    label="Institution"
                    disabled={mode === "edit"}
                    value={draft.institutionId ?? ""}
                    onChange={(v) => update("institutionId", v)}
                    options={[
                      { value: "", label: "Choose an institution" },
                      ...view.institutions
                        .filter(
                          (i) =>
                            i.status === "ACTIVE" ||
                            i.id === draft.institutionId,
                        )
                        .map((i) => ({ value: i.id, label: i.name })),
                    ]}
                  />
                </label>
                {mode === "account" &&
                  fields([
                    {
                      key: "product",
                      label: "Account product",
                      options: BANKING_PRODUCTS,
                    },
                    {
                      key: "currency",
                      label: "Account currency",
                      options: [
                        "INR",
                        "USD",
                        "EUR",
                        "GBP",
                        "JPY",
                        "KWD",
                        "BHD",
                        "CHF",
                      ],
                    },
                  ])}
                {fields([
                  {
                    key: "regulatory",
                    label: "Regulatory classification",
                    options: REGULATORY_CLASSES,
                  },
                  ...baseFields,
                ])}
                <div className="banking-form-row">
                  <Checkbox
                    label="Favorite"
                    checked={favorite}
                    onChange={setFavorite}
                  />
                  <Checkbox
                    label="Hide from default list"
                    checked={hidden}
                    onChange={setHidden}
                  />
                </div>
              </>
            )}
            {(mode === "account" || mode === "ownership") && (
              <fieldset>
                <legend>Beneficial ownership</legend>
                <p>
                  Leave shares blank when unknown. Shares use fractions: 1 =
                  100%, 0.5 = 50%.
                </p>
                {owners.map((o, i) => (
                  <div className="banking-owner-row" key={i}>
                    <Select
                      label={`Owner ${i + 1}`}
                      value={o.ownerId}
                      onChange={(ownerId) =>
                        setOwners(
                          owners.map((v, n) =>
                            n === i ? { ...v, ownerId } : v,
                          ),
                        )
                      }
                      options={[
                        { value: "", label: "Choose owner" },
                        ...view.owners.map((v) => ({
                          value: v.id,
                          label: v.label,
                        })),
                      ]}
                    />
                    <TextInput
                      label={`Share ${i + 1}`}
                      value={o.share}
                      onChange={(e) =>
                        setOwners(
                          owners.map((v, n) =>
                            n === i ? { ...v, share: e.target.value } : v,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        setOwners(owners.filter((_, n) => n !== i))
                      }
                    >
                      Remove
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  onClick={() =>
                    setOwners([
                      ...owners,
                      {
                        ownerId: "",
                        share: "",
                        role: "BENEFICIAL",
                        visibility: "MANAGE",
                      },
                    ])
                  }
                >
                  Add ownership row
                </Button>
              </fieldset>
            )}
            {mode === "account" &&
              fields([
                {
                  key: "amount",
                  label: "Initial reported balance (optional)",
                  hint: "Blank means unknown. Enter 0 only for a confirmed zero.",
                },
                {
                  key: "balanceType",
                  label: "Initial balance type",
                  options: ["CURRENT_REPORTED", "AVAILABLE", "BOOK"],
                },
                ...observationFields,
                { key: "note", label: "Observation note (optional)" },
              ])}
            {mode === "balance" && (
              <>
                {fields([
                  {
                    key: "balanceType",
                    label: "Balance type",
                    options: ["CURRENT_REPORTED", "AVAILABLE", "BOOK"],
                  },
                  {
                    key: "amount",
                    label: "Recorded amount",
                    hint: "Blank explicitly records an unknown value; zero is a confirmed zero.",
                  },
                  ...observationFields,
                  { key: "note", label: "Observation note (optional)" },
                ])}
                <label className="banking-select-label">
                  <span>Correct an earlier observation (optional)</span>
                  <Select
                    label="Correct earlier balance"
                    value={draft.supersedesId ?? ""}
                    onChange={(v) => {
                      const old = view.history.find((h) => h.id === v);
                      setDraft((d) => ({
                        ...d,
                        supersedesId: v,
                        ...(old
                          ? {
                              observedDate: old.reportedAsOf.slice(0, 10),
                              amount: majorText(old.reportedMoney),
                            }
                          : {}),
                      }));
                    }}
                    options={[
                      { value: "", label: "New observation" },
                      ...view.history
                        .filter((h) => h.balanceType === draft.balanceType)
                        .map((h) => ({
                          value: h.id,
                          label: `${h.reportedAsOf} · ${majorText(h.reportedMoney) || "Unknown"}`,
                        })),
                    ]}
                  />
                </label>
              </>
            )}
            {isTerms && (
              <fieldset>
                <legend>Recorded deposit contract</legend>
                {fields(
                  draft.product === "FIXED_DEPOSIT" ? fdFields : rdFields,
                )}
                {fields(depositFields)}
                {accountSelect(
                  "fundingAccountId",
                  "Funding account (reference only)",
                )}
                {draft.product === "FIXED_DEPOSIT" &&
                  accountSelect(
                    "payoutAccountId",
                    "Payout account (reference only)",
                  )}
                {mode !== "account" && fields(observationFields)}
              </fieldset>
            )}
            {mode === "contribution" && (
              <>
                {fields([
                  { key: "dueDate", label: "Scheduled due date", date: true },
                  {
                    key: "paidDate",
                    label: "Actually observed payment date (blank for skipped)",
                    date: true,
                  },
                  {
                    key: "amount",
                    label: "Actually contributed amount (blank for skipped)",
                  },
                  {
                    key: "contributionStatus",
                    label: "Observation status",
                    options: [
                      "PAID",
                      "PARTIAL",
                      "SKIPPED",
                      "REVERSED",
                      "UNKNOWN",
                    ],
                  },
                  {
                    key: "source",
                    label: "Source",
                    options: ["USER_ENTRY", "BANK_APP", "BANK_DOCUMENT"],
                  },
                ])}
                <label className="banking-select-label">
                  <span>Correct earlier contribution</span>
                  <Select
                    label="Correct contribution"
                    value={draft.supersedesId ?? ""}
                    onChange={(v) => {
                      const old = view.history.find((h) => h.id === v);
                      setDraft((d) => ({
                        ...d,
                        supersedesId: v,
                        ...(old
                          ? {
                              observedDate: old.reportedAsOf.slice(0, 10),
                              amount: majorText(old.reportedMoney),
                            }
                          : {}),
                      }));
                    }}
                    options={[
                      { value: "", label: "New observation" },
                      ...view.contributions.map((c) => ({
                        value: c.id,
                        label: `${c.dueDate} · ${labelText(c.status)} · ${majorText(c.amount)}`,
                      })),
                    ]}
                  />
                </label>
              </>
            )}
            {mode === "restriction" &&
              fields([
                {
                  key: "kind",
                  label: "Restriction kind",
                  options: ["HOLD", "LIEN", "LOCK_IN", "OTHER"],
                },
                {
                  key: "extent",
                  label: "Extent",
                  options: ["AMOUNT", "FULL", "UNKNOWN"],
                },
                {
                  key: "amount",
                  label: "Amount (only for amount restriction)",
                },
                {
                  key: "availability",
                  label: "Already included in available balance?",
                  options: ["UNKNOWN", "INCLUDED", "ADDITIONAL"],
                },
                {
                  key: "overlap",
                  label: "Overlap with other restrictions",
                  options: ["UNKNOWN", "DISJOINT"],
                },
                { key: "effectiveDate", label: "Effective on", date: true },
                {
                  key: "releaseDate",
                  label: "Confirmed release date (optional)",
                  date: true,
                },
                {
                  key: "source",
                  label: "Source",
                  options: ["USER_ENTRY", "BANK_APP", "BANK_DOCUMENT"],
                },
              ])}
            {mode === "allocation" && (
              <>
                {fields([
                  { key: "purpose", label: "What is this money for?" },
                  { key: "amount", label: "Amount to earmark" },
                  { key: "effectiveDate", label: "Effective on", date: true },
                ])}
                <label className="banking-select-label">
                  <span>Owner (optional)</span>
                  <Select
                    label="Earmark owner"
                    value={draft.ownerId ?? ""}
                    onChange={(v) => update("ownerId", v)}
                    options={[
                      { value: "", label: "Not assigned" },
                      ...view.owners.map((o) => ({
                        value: o.id,
                        label: o.label,
                      })),
                    ]}
                  />
                </label>
              </>
            )}
            {mode === "lifecycle" && (
              <>
                {fields([
                  {
                    key: "lifecycleStatus",
                    label: "Observed outcome",
                    options: [
                      "MATURED",
                      "RENEWED",
                      "CLOSED",
                      "PREMATURELY_CLOSED",
                    ],
                  },
                  {
                    key: "amount",
                    label: "Actually received payout (optional)",
                  },
                  ...observationFields,
                  { key: "notes", label: "Evidence and notes" },
                ])}
                {accountSelect(
                  "destinationAccountId",
                  "Recorded payout destination",
                )}
                <p>
                  Recording an outcome does not credit the destination or post a
                  transaction. Record the bank balance separately.
                </p>
              </>
            )}
            {duplicate && (
              <div role="status">
                <p>
                  A similar masked reference exists at this institution. These
                  remain separate accounts; no automatic merge occurs.
                </p>
                <Checkbox
                  label="I reviewed this possible duplicate"
                  checked={ack}
                  onChange={setAck}
                />
              </div>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="validation">
            {error}
          </p>
        )}
        <div className="banking-form-actions">
          <Button type="button" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" busy={busy} type="submit">
            {review ? "Save to workspace" : "Review details"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
