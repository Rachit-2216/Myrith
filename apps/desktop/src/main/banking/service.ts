import type Database from "better-sqlite3-multiple-ciphers";
import { randomUUID, createHash } from "node:crypto";
import {
  FinanceError,
  Money,
  utcInstant,
  type DataClassification,
  type FinancialAccount,
  type SourceEvidence,
  type ObservationSelection,
  type MoneyDTO,
} from "@myrith/finance-core";
import {
  BankingError,
  validateBankingCommand,
  validateBankingQuery,
  validateInstitution,
  validateBankingAccount,
  validateFdTerms,
  validateRdTerms,
  validateContribution,
  validateRestriction,
  expectedRevision,
  CORE_ACCOUNT_KIND,
  isTermProduct,
  selectBankingBalance,
  selectContributions,
  deriveContributedPrincipal,
  bankingLiquidity,
  bankingTotals,
  rdSchedule,
  businessDateEnd,
  type BankingCommand,
  type BankingQuery,
  type EntityReference,
  type FdTerms,
  type RdTerms,
  type BalanceDraft,
  type Restriction,
} from "@myrith/banking";
import { FinanceService } from "../finance/services";
import { FinanceRepository } from "../finance/repository";
import {
  BankingRepository,
  canonical,
  decodeCursor,
  encodeCursor,
} from "./repository";
import type {
  BankingView,
  BankingAccountView,
} from "../../shared/banking-view";
export type BankingOptions = {
  now?: () => string;
  failpoint?: (point: string) => void;
};
export class BankingService {
  private readonly repo: BankingRepository;
  private readonly core: FinanceRepository;
  private readonly finance: FinanceService;
  private readonly now: () => string;
  constructor(
    db: Database.Database,
    private readonly profileId: string,
    private readonly classification: DataClassification,
    private readonly options: BankingOptions = {},
  ) {
    this.repo = new BankingRepository(db, profileId);
    this.core = new FinanceRepository(db, profileId);
    this.now = options.now ?? (() => new Date().toISOString());
    this.finance = new FinanceService(db, profileId, classification, {
      now: this.now,
    });
  }
  execute(
    kind: "command" | "query",
    input: unknown,
  ): EntityReference | BankingView {
    try {
      if (kind === "query") return this.query(validateBankingQuery(input));
      if (kind !== "command") throw new FinanceError("INVALID_RECORD");
      const c = validateBankingCommand(input),
        hash = createHash("sha256").update(canonical(c)).digest("hex");
      return this.repo.transaction(() => {
        const old = this.repo.operation(c.operationId);
        if (old) {
          if (old.request_hash !== hash || old.kind !== c.type)
            throw new FinanceError("DUPLICATE_ID");
          return { id: old.entity_id, revision: old.revision };
        }
        const at = utcInstant(this.now()),
          result = this.command(c, at);
        this.options.failpoint?.("banking");
        this.repo.recordOperation(
          c.operationId,
          hash,
          result.id,
          result.revision,
          c.type,
        );
        return result;
      });
    } catch (error) {
      if (error instanceof BankingError) {
        const mapping = {
          INVALID_REFERENCE: "REFERENCE_MISMATCH",
          REVISION_CONFLICT: "INVALID_TRANSITION",
          INVALID_LINEAGE: "REFERENCE_MISMATCH",
          INVALID_TERMS: "INVALID_RECORD",
          INVALID_BANKING_RECORD: "INVALID_RECORD",
          INVALID_TRANSITION: "INVALID_TRANSITION",
          DUPLICATE_ID: "DUPLICATE_ID",
        } as const;
        throw new FinanceError(mapping[error.code]);
      }
      throw error;
    }
  }
  private audit(
    operation: string,
    kind: string,
    id: string,
    at: string,
    before: unknown,
    after: unknown,
  ) {
    this.core.audit(
      randomUUID(),
      operation,
      "banking." + kind,
      id,
      at,
      before,
      after,
    );
  }
  private today(at: string): string {
    return new Date(at).toLocaleDateString("en-CA", {
      timeZone: "Asia/Kolkata",
    });
  }
  private past(date: string, at: string) {
    if (date > this.today(at)) throw new FinanceError("INVALID_DATE");
  }
  private account(id: string, active = false) {
    const metadata = this.repo.require("account", id),
      account = this.core.require("account", id);
    if (active && account.status !== "ACTIVE")
      throw new FinanceError("INVALID_TRANSITION");
    return { metadata, account };
  }
  private evidence(
    date: string,
    at: string,
    choice: string,
    accountId: string | null = null,
    note: string | null = null,
  ): SourceEvidence {
    this.past(date, at);
    const v: SourceEvidence = {
      profileId: this.profileId,
      id: randomUUID(),
      sourceType: "MANUAL",
      providerRef: null,
      accountScope: accountId,
      externalId: null,
      sourceVersion: "1",
      observedDate: date,
      observedAt: null,
      retrievedAt: at,
      recordedAt: at,
      periodStart: null,
      periodEnd: null,
      verification: "USER_CONFIRMED",
      status: "ACCEPTED",
      coverage: "FULL",
      fingerprint: null,
      description:
        (choice === "BANK_APP"
          ? "User copied from bank app"
          : choice === "BANK_DOCUMENT"
            ? "User copied from bank document"
            : "User entered Banking observation") + (note ? ": " + note : ""),
      supersedesId: null,
      classification: this.classification,
    };
    this.finance.execute("recordSource", v);
    return v;
  }
  private links(terms: FdTerms | RdTerms, account: FinancialAccount) {
    for (const id of [
      terms.fundingAccountId,
      ...("payoutAccountId" in terms ? [terms.payoutAccountId] : []),
    ])
      if (id !== null) {
        const target = this.account(id).account;
        if (
          target.currency !== account.currency ||
          target.id === account.id ||
          target.status === "CLOSED"
        )
          throw new FinanceError("REFERENCE_MISMATCH");
      }
  }
  private fundingCycle(terms: FdTerms | RdTerms) {
    const seen = new Set([terms.accountId]);
    let id = terms.fundingAccountId;
    while (id) {
      if (seen.has(id)) throw new FinanceError("REFERENCE_MISMATCH");
      seen.add(id);
      const parent = this.repo.get("fd", id) ?? this.repo.get("rd", id);
      id = parent?.fundingAccountId ?? null;
    }
  }
  private balance(
    accountId: string,
    b: BalanceDraft,
    supersedesId: string | null,
    at: string,
  ): EntityReference {
    const { account } = this.account(accountId, true);
    this.past(b.observedDate, at);
    if (b.amount !== null && b.amount.currency !== account.currency)
      throw new FinanceError("CURRENCY_MISMATCH");
    if (supersedesId !== null) {
      const old = this.core.require("balance", supersedesId);
      if (this.core.list("balance").some((r) => r.supersedesId === old.id))
        throw new FinanceError("REFERENCE_MISMATCH");
    }
    const source = this.evidence(
        b.observedDate,
        at,
        b.source,
        accountId,
        b.note ?? null,
      ),
      id = randomUUID();
    this.finance.execute("recordBalance", {
      profileId: this.profileId,
      id,
      accountId,
      balanceType: b.balanceType,
      currency: account.currency,
      reportedMoney: b.amount,
      sourceId: source.id,
      reportedAsOf: b.observedDate,
      recordedAt: at,
      acceptance: "ACCEPTED",
      coverage: b.amount === null ? "UNKNOWN" : "FULL",
      supersedesId,
    });
    return { id, revision: 1 };
  }
  private ownership(
    accountId: string,
    rows: Extract<BankingCommand, { type: "ownership.replace" }>["ownership"],
    at: string,
  ) {
    this.finance.execute("setOwnership", {
      accountId,
      ownership: rows.map((row) => ({ ...row, accountId, recordedAt: at })),
    });
  }
  private command(c: BankingCommand, at: string): EntityReference {
    const id = randomUUID(),
      date = this.today(at);
    switch (c.type) {
      case "institution.create": {
        const v = validateInstitution({
          profileId: this.profileId,
          id,
          catalogId: c.catalogId,
          name: c.name,
          country: c.country,
          category: c.category,
          status: "ACTIVE",
          revision: 1,
          createdAt: at,
          updatedAt: at,
        });
        this.repo.put("institution", v);
        this.audit(c.type, "institution", id, at, null, v);
        return { id, revision: 1 };
      }
      case "institution.update": {
        const old = this.repo.require("institution", c.institutionId);
        expectedRevision(old.revision, c.expectedRevision);
        if (at < old.updatedAt) throw new FinanceError("INVALID_INSTANT");
        const v = validateInstitution({
          ...old,
          catalogId: c.catalogId,
          name: c.name,
          country: c.country,
          category: c.category,
          status: c.status,
          revision: old.revision + 1,
          updatedAt: at,
        });
        this.repo.put("institution", v);
        this.audit(c.type, "institution", v.id, at, old, v);
        return { id: v.id, revision: v.revision };
      }
      case "owner.create":
        this.finance.execute("registerOwner", {
          profileId: this.profileId,
          id,
          label: c.label,
          kind: c.kind,
          createdAt: at,
        });
        return { id, revision: 1 };
      case "account.create": {
        const institution = this.repo.require("institution", c.institutionId);
        if (institution.status !== "ACTIVE")
          throw new FinanceError("INVALID_TRANSITION");
        if (c.openedDate) this.past(c.openedDate, at);
        const source = this.evidence(
          c.initialBalance?.observedDate ?? date,
          at,
          c.initialBalance?.source ?? "USER_ENTRY",
          id,
        );
        const account: FinancialAccount = {
          profileId: this.profileId,
          id,
          kind: CORE_ACCOUNT_KIND[c.product],
          financialClass: "ASSET",
          institutionRef: institution.id,
          label: c.label,
          maskedIdentifier: c.maskedReference,
          currency: c.currency,
          status: "ACTIVE",
          sourceId: source.id,
          createdAt: at,
          updatedAt: at,
        };
        this.finance.execute("registerAccount", account);
        this.finance.execute("registerPosition", {
          profileId: this.profileId,
          id: randomUUID(),
          accountId: id,
          underlyingKey: "banking:" + id,
          kind: isTermProduct(c.product) ? "DEPOSIT" : "CASH",
          currency: c.currency,
          label: c.label,
          sourceId: source.id,
          status: "ACTIVE",
          createdAt: at,
        });
        this.ownership(id, c.ownership, at);
        const v = validateBankingAccount(
          {
            profileId: this.profileId,
            accountId: id,
            institutionId: institution.id,
            product: c.product,
            regulatory: c.regulatory,
            nickname: c.nickname,
            maskedReference: c.maskedReference,
            branch: c.branch,
            ifsc: c.ifsc,
            openedDate: c.openedDate,
            hidden: c.hidden,
            favorite: c.favorite,
            displayOrder: c.displayOrder,
            freshnessDays: c.freshnessDays,
            revision: 1,
          },
          account,
          institution,
        );
        this.repo.put("account", v);
        if (c.fdTerms) {
          const t = validateFdTerms(
            {
              ...c.fdTerms,
              profileId: this.profileId,
              accountId: id,
              sourceId: source.id,
              revision: 1,
            },
            account,
          );
          this.past(t.openedDate, at);
          if (t.status !== "ACTIVE" && t.status !== "UNKNOWN")
            throw new FinanceError("INVALID_TRANSITION");
          this.links(t, account);
          this.repo.put("fd", t);
        }
        if (c.rdTerms) {
          const t = validateRdTerms(
            {
              ...c.rdTerms,
              profileId: this.profileId,
              accountId: id,
              sourceId: source.id,
              revision: 1,
            },
            account,
          );
          this.past(t.startDate, at);
          if (t.status !== "ACTIVE" && t.status !== "UNKNOWN")
            throw new FinanceError("INVALID_TRANSITION");
          rdSchedule(t, date);
          this.links(t, account);
          this.repo.put("rd", t);
        }
        if (c.initialBalance) this.balance(id, c.initialBalance, null, at);
        this.audit(c.type, "account", id, at, null, v);
        return { id, revision: 1 };
      }
      case "account.update": {
        const { account, metadata } = this.account(c.accountId, true);
        expectedRevision(metadata.revision, c.expectedRevision);
        if (c.openedDate) this.past(c.openedDate, at);
        const v = validateBankingAccount(
          {
            ...metadata,
            regulatory: c.regulatory,
            nickname: c.nickname,
            maskedReference: c.maskedReference,
            branch: c.branch,
            ifsc: c.ifsc,
            openedDate: c.openedDate,
            hidden: c.hidden,
            favorite: c.favorite,
            displayOrder: c.displayOrder,
            freshnessDays: c.freshnessDays,
            revision: metadata.revision + 1,
          },
          account,
          this.repo.require("institution", metadata.institutionId),
        );
        this.finance.execute("changeAccountLabel", {
          accountId: account.id,
          label: c.label,
          at,
        });
        this.repo.put("account", v);
        this.audit(c.type, "account", account.id, at, metadata, v);
        return { id: account.id, revision: v.revision };
      }
      case "account.lifecycle": {
        const { metadata } = this.account(c.accountId);
        if (c.status === "CLOSED" && isTermProduct(metadata.product))
          throw new FinanceError("INVALID_TRANSITION");
        expectedRevision(metadata.revision, c.expectedRevision);
        this.finance.execute("changeAccountStatus", {
          accountId: c.accountId,
          status: c.status,
          at,
        });
        const v = { ...metadata, revision: metadata.revision + 1 };
        this.repo.put("account", v);
        this.audit(c.type, "account", c.accountId, at, metadata, v);
        return { id: c.accountId, revision: v.revision };
      }
      case "ownership.replace": {
        const { metadata } = this.account(c.accountId, true);
        expectedRevision(metadata.revision, c.expectedRevision);
        this.ownership(c.accountId, c.ownership, at);
        this.repo.put("account", {
          ...metadata,
          revision: metadata.revision + 1,
        });
        return { id: c.accountId, revision: metadata.revision + 1 };
      }
      case "balance.record":
        return this.balance(c.accountId, c, c.supersedesId, at);
      case "fd.terms":
      case "rd.terms": {
        const { account } = this.account(c.accountId, true),
          kind = c.type === "fd.terms" ? "fd" : "rd",
          old = this.repo.require(kind, c.accountId);
        expectedRevision(old.revision, c.expectedRevision);
        this.past(c.observedDate, at);
        if (c.terms.status !== old.status)
          throw new FinanceError("INVALID_TRANSITION");
        const source = this.evidence(c.observedDate, at, c.source, c.accountId),
          v =
            kind === "fd"
              ? validateFdTerms(
                  {
                    ...c.terms,
                    profileId: this.profileId,
                    accountId: c.accountId,
                    sourceId: source.id,
                    revision: old.revision + 1,
                  },
                  account,
                )
              : validateRdTerms(
                  {
                    ...c.terms,
                    profileId: this.profileId,
                    accountId: c.accountId,
                    sourceId: source.id,
                    revision: old.revision + 1,
                  },
                  account,
                );
        this.past("openedDate" in v ? v.openedDate : v.startDate, at);
        this.links(v, account);
        this.fundingCycle(v);
        if ("installment" in v) rdSchedule(v, date);
        if (kind === "fd") this.repo.put("fd", v as FdTerms);
        else this.repo.put("rd", v as RdTerms);
        this.audit(c.type, kind, c.accountId, at, old, v);
        return { id: c.accountId, revision: v.revision };
      }
      case "deposit.lifecycle": {
        const { account, metadata } = this.account(c.accountId, true),
          kind =
            metadata.product === "FIXED_DEPOSIT"
              ? "fd"
              : metadata.product === "RECURRING_DEPOSIT"
                ? "rd"
                : null;
        if (kind === null) throw new FinanceError("REFERENCE_MISMATCH");
        const old = this.repo.require(kind, c.accountId);
        expectedRevision(old.revision, c.expectedRevision);
        this.past(c.observedDate, at);
        if (
          ["CLOSED", "PREMATURELY_CLOSED", "RENEWED"].includes(old.status) ||
          c.status === old.status ||
          c.observedDate <
            ("openedDate" in old ? old.openedDate : old.startDate)
        )
          throw new FinanceError("INVALID_TRANSITION");
        if (
          c.status === "MATURED" &&
          old.maturityDate !== null &&
          c.observedDate < old.maturityDate
        )
          throw new FinanceError("INVALID_TRANSITION");
        if (c.payout && c.payout.currency !== account.currency)
          throw new FinanceError("CURRENCY_MISMATCH");
        if (c.destinationAccountId) {
          const target = this.account(c.destinationAccountId).account;
          if (target.currency !== account.currency || target.id === account.id)
            throw new FinanceError("REFERENCE_MISMATCH");
        }
        if (c.eventId) {
          const event = this.core.require("event", c.eventId);
          if (!["POSTED", "DISPUTED"].includes(event.status))
            throw new FinanceError("REFERENCE_MISMATCH");
        }
        const source = this.evidence(c.observedDate, at, c.source, c.accountId),
          v = {
            ...old,
            status: c.status,
            sourceId: source.id,
            revision: old.revision + 1,
          };
        if (kind === "fd") this.repo.put("fd", v as FdTerms);
        else this.repo.put("rd", v as RdTerms);
        this.repo.db
          .prepare(
            "INSERT INTO banking_lifecycle VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
          )
          .run(
            this.profileId,
            id,
            c.accountId,
            c.status,
            c.observedDate,
            account.currency,
            c.payout?.minor ?? null,
            c.destinationAccountId,
            c.eventId,
            source.id,
            c.notes ?? "",
            at,
          );
        this.audit(c.type, kind, c.accountId, at, old, v);
        if (["CLOSED", "PREMATURELY_CLOSED"].includes(c.status)) {
          this.finance.execute("changeAccountStatus", {
            accountId: c.accountId,
            status: "CLOSED",
            at,
          });
          this.repo.put("account", {
            ...metadata,
            revision: metadata.revision + 1,
          });
          this.audit(c.type, "account", c.accountId, at, metadata, {
            ...metadata,
            revision: metadata.revision + 1,
          });
        }
        return { id: c.accountId, revision: v.revision };
      }
      case "contribution.record": {
        const { account } = this.account(c.accountId, true),
          terms = this.repo.require("rd", c.accountId);
        if (!["ACTIVE", "RESTRICTED", "UNKNOWN"].includes(terms.status))
          throw new FinanceError("INVALID_TRANSITION");
        this.past(c.paidDate ?? c.dueDate, at);
        if (!rdSchedule(terms, date).some((s) => s.dueDate === c.dueDate))
          throw new FinanceError("REFERENCE_MISMATCH");
        const rows = this.repo
          .list("contribution")
          .filter((r) => r.accountId === account.id);
        if (c.supersedesId) {
          const old = this.repo.require("contribution", c.supersedesId);
          if (
            old.accountId !== account.id ||
            old.dueDate !== c.dueDate ||
            rows.some((r) => r.supersedesId === old.id) ||
            old.recordedAt > at
          )
            throw new FinanceError("REFERENCE_MISMATCH");
        } else if (rows.some((r) => r.dueDate === c.dueDate))
          throw new FinanceError("DUPLICATE_ID");
        const source = this.evidence(
            c.paidDate ?? c.dueDate,
            at,
            c.source,
            c.accountId,
          ),
          v = validateContribution(
            {
              profileId: this.profileId,
              id,
              accountId: account.id,
              dueDate: c.dueDate,
              paidDate: c.paidDate,
              amount: c.amount,
              status: c.status,
              sourceId: source.id,
              supersedesId: c.supersedesId,
              recordedAt: at,
            },
            account,
            source,
          );
        this.repo.put("contribution", v, account.currency);
        return { id, revision: 1 };
      }
      case "restriction.record": {
        const { account } = this.account(c.accountId, true);
        this.past(c.effectiveDate, at);
        if (c.releaseDate) this.past(c.releaseDate, at);
        const source = this.evidence(
            c.effectiveDate,
            at,
            c.source,
            c.accountId,
          ),
          v = validateRestriction(
            {
              profileId: this.profileId,
              id,
              accountId: c.accountId,
              kind: c.kind,
              extent: c.extent,
              amount: c.amount,
              availability: c.availability,
              overlap: c.overlap,
              effectiveDate: c.effectiveDate,
              releaseDate: c.releaseDate,
              sourceId: source.id,
              revision: 1,
            },
            account,
          );
        this.repo.put("restriction", v, account.currency);
        this.audit(c.type, "restriction", id, at, null, v);
        return { id, revision: 1 };
      }
      case "restriction.release": {
        const old = this.repo.require("restriction", c.restrictionId),
          { account } = this.account(old.accountId);
        expectedRevision(old.revision, c.expectedRevision);
        if (old.releaseDate !== null || c.releaseDate < old.effectiveDate)
          throw new FinanceError("INVALID_TRANSITION");
        this.past(c.releaseDate, at);
        const source = this.evidence(c.releaseDate, at, c.source, account.id),
          v = validateRestriction(
            {
              ...old,
              releaseDate: c.releaseDate,
              sourceId: source.id,
              revision: old.revision + 1,
            },
            account,
          );
        this.repo.put("restriction", v, account.currency);
        this.audit(c.type, "restriction", old.id, at, old, v);
        return { id: old.id, revision: v.revision };
      }
      case "allocation.create":
        this.account(c.accountId, true);
        this.past(c.effectiveDate, at);
        this.finance.execute("recordAllocation", {
          profileId: this.profileId,
          id,
          accountId: c.accountId,
          ownerId: c.ownerId,
          purpose: c.purpose,
          amount: c.amount,
          effectiveDate: c.effectiveDate,
          status: "EARMARKED",
          goalRef: null,
          paymentEventId: null,
          createdAt: at,
          updatedAt: at,
        });
        return { id, revision: 1 };
      case "allocation.release": {
        const old = this.core.require("allocation", c.allocationId);
        this.account(old.accountId);
        this.finance.execute("transitionAllocation", {
          allocationId: c.allocationId,
          status: "RELEASED",
          paymentEventId: null,
          at,
        });
        return { id: c.allocationId, revision: 1 };
      }
    }
  }
  private query(q: BankingQuery): BankingView {
    const asOf = "asOf" in q ? q.asOf : this.today(this.now()),
      end = businessDateEnd(asOf),
      sources = this.core.list("source"),
      owners = this.core.list("owner"),
      institutions = this.repo.list("institution");
    const response: BankingView = {
      asOf,
      classification: this.classification,
      institutions,
      owners,
      accounts: [],
      totals: [],
      history: [],
      contributions: [],
      sources: [],
      nextCursor: null,
      totalAccounts: 0,
      schedule: [],
      scheduleTotal: 0,
      activity: [],
      lifecycle: [],
      ledgerComparison: null,
    };
    if (q.type === "catalog" || q.type === "owners") return response;
    if ("accountId" in q) this.account(q.accountId);
    const allSnapshots = this.core.list("balance"),
      allContributions = this.repo.list("contribution"),
      allocations = this.core.allocationsAt(end),
      allRestrictions = this.repo.list("restriction");
    const build = (
      id: string,
    ): { view: BankingAccountView; selection: ObservationSelection } => {
      const { account: current, metadata } = this.account(id);
      const account = this.historicalAccount(current, end),
        snapshots = allSnapshots.filter((s) => s.accountId === id),
        fd = this.historicalTerms("fd", id, end),
        rd = this.historicalTerms("rd", id, end),
        contributions = allContributions.filter((c) => c.accountId === id),
        relevantIds = new Set([
          ...snapshots.map((v) => v.sourceId),
          ...contributions.map((v) => v.sourceId),
        ]),
        bySource = new Map(sources.map((v) => [v.id, v]));
      for (const sourceId of relevantIds) {
        let source = bySource.get(sourceId);
        while (source?.supersedesId) {
          if (relevantIds.has(source.supersedesId)) break;
          relevantIds.add(source.supersedesId);
          source = bySource.get(source.supersedesId);
        }
      }
      const accountSources = sources.filter((v) => relevantIds.has(v.id)),
        actual = rd
          ? deriveContributedPrincipal(
              account,
              contributions,
              accountSources,
              asOf,
            )
          : null;
      let selection = selectBankingBalance(
        account,
        metadata,
        snapshots,
        accountSources,
        asOf,
      );
      if (
        selection.reportedMoney === null &&
        selection.state === "MISSING" &&
        selection.snapshotIds.length === 0 &&
        fd &&
        this.core.require("source", fd.sourceId).recordedAt <= end
      )
        selection = {
          ...selection,
          state: "KNOWN",
          reportedMoney: fd.principal,
          coverage: "PARTIAL",
          sourceIds: [fd.sourceId],
          snapshotIds: [],
          flags: [
            ...selection.flags,
            "RECORDED_PRINCIPAL_ONLY",
            "INTEREST_UNCONFIRMED",
          ],
        };
      if (
        selection.reportedMoney === null &&
        selection.state === "MISSING" &&
        selection.snapshotIds.length === 0 &&
        actual?.amount
      )
        selection = {
          ...selection,
          state: "KNOWN",
          reportedMoney: actual.amount,
          coverage: "PARTIAL",
          sourceIds: actual.sourceIds,
          snapshotIds: [],
          flags: [...selection.flags, "OBSERVED_CONTRIBUTIONS_ONLY"],
        };
      const available = selectBankingBalance(
          account,
          metadata,
          snapshots,
          accountSources,
          asOf,
          "AVAILABLE",
        ),
        restrictions = allRestrictions
          .filter((r) => r.accountId === id)
          .map((r) => this.historicalRestriction(r, end))
          .filter(
            (r) =>
              r.effectiveDate <= asOf &&
              this.core.require("source", r.sourceId).recordedAt <= end,
          ),
        funds = allocations.filter((a) => a.accountId === id),
        liquidity = bankingLiquidity({
          account,
          product: metadata.product,
          asOf,
          available,
          restrictions,
          allocations: funds,
        }),
        ownership = this.core.ownershipAt(id, end);
      const observed =
          allSnapshots
            .filter((s) => selection.snapshotIds.includes(s.id))
            .map((s) => s.reportedAsOf.slice(0, 10))
            .sort()
            .at(-1) ??
          selection.sourceIds
            .map((id) => this.core.require("source", id).observedDate)
            .filter((d): d is string => d !== null && d <= asOf)
            .sort()
            .at(-1) ??
          null,
        availableDate =
          allSnapshots
            .filter((s) => available.snapshotIds.includes(s.id))
            .map((s) => s.reportedAsOf.slice(0, 10))
            .sort()
            .at(-1) ?? null;
      return {
        view: {
          account,
          metadata,
          institution: this.repo.require("institution", metadata.institutionId),
          ownership,
          balance: {
            amount: selection.reportedMoney,
            state: selection.state,
            observedDate: observed,
            sourceIds: selection.sourceIds,
            flags: selection.flags,
          },
          available: {
            amount: available.reportedMoney,
            state: available.state,
            observedDate: availableDate,
          },
          liquidity: {
            unallocated: liquidity.unallocated,
            earmarked: liquidity.earmarked,
            available: liquidity.bankAvailable,
            flags: liquidity.flags,
          },
          fd,
          rd,
          contributed: actual?.amount ?? null,
          restrictions,
          allocations: funds,
        },
        selection,
      };
    };
    const scope = "scope" in q ? q.scope : "ALL",
      population = (
        "accountId" in q
          ? [this.repo.require("account", q.accountId)]
          : this.repo.list("account")
      )
        .map((m) => build(m.accountId))
        .filter((v) => v.view.account.createdAt <= end),
      all = population.filter(
        (v) =>
          scope === "ALL" ||
          (scope === "CLOSED"
            ? v.view.account.status === "CLOSED"
            : v.view.account.status !== "CLOSED"),
      );
    const totals =
      "accountId" in q
        ? []
        : bankingTotals({
            profileId: this.profileId,
            scope,
            owners,
            entries: population.map(({ view: v, selection }) => ({
              account: v.account,
              details: v.metadata,
              selection,
              underlyingKey: "banking:" + v.account.id,
              fundingAccountId: (v.fd ?? v.rd)?.fundingAccountId ?? null,
              fundingRelationship:
                (v.fd ?? v.rd)?.fundingRelationship ?? "SEPARATE",
              ownership: v.ownership,
            })),
          });
    response.totals = totals.map((t) => {
      const entries = all.filter((v) =>
          t.accountIds.includes(v.view.account.id),
        ),
        sum = (get: (v: BankingAccountView) => MoneyDTO | null) =>
          entries
            .reduce((n, v) => n + BigInt(get(v.view)?.minor ?? "0"), 0n)
            .toString(),
        money = (minor: string): MoneyDTO => ({ currency: t.currency, minor });
      return {
        currency: t.currency,
        knownAssets: t.knownRecorded,
        currentAssets: t.completeCurrent,
        knownAccountCount: entries.filter(
          (v) =>
            v.view.balance.amount !== null &&
            v.view.balance.state !== "CONFLICT",
        ).length,
        availableAccountCount: entries.filter(
          (v) =>
            !isTermProduct(v.view.metadata.product) &&
            v.view.available.state === "KNOWN" &&
            v.view.available.amount !== null,
        ).length,
        unallocatedAccountCount: entries.filter(
          (v) => v.view.liquidity.unallocated !== null,
        ).length,
        unattributed: t.unattributed,
        knownAvailable: money(
          sum((v) =>
            isTermProduct(v.metadata.product) || v.available.state !== "KNOWN"
              ? null
              : v.available.amount,
          ),
        ),
        knownEarmarked: money(sum((v) => v.liquidity.earmarked)),
        knownUnallocated: money(sum((v) => v.liquidity.unallocated)),
        partial: t.coverage !== "FULL",
        flags: t.flags,
        owners: t.ownerAmounts.map((o) => ({ ...o })),
      };
    });
    response.totalAccounts = all.length;
    if ("accountId" in q) {
      const chosen = all.find((v) => v.view.account.id === q.accountId);
      if (!chosen) throw new FinanceError("REFERENCE_MISMATCH");
      response.accounts = [chosen.view];
      this.accountExtras(response, chosen.view, end);
      if (q.type === "account") {
        response.history = this.repo
          .history(q.accountId, asOf, 25, null)
          .map((r) => this.core.require("balance", r.id));
        response.contributions = this.repo.contributionPage(
          q.accountId,
          asOf,
          25,
          null,
        );
        if (chosen.view.rd) {
          const schedule = rdSchedule(
            chosen.view.rd,
            asOf,
            selectContributions(
              chosen.view.account,
              allContributions.filter((c) => c.accountId === q.accountId),
              sources,
              asOf,
            ),
          );
          response.schedule = schedule.slice(0, 25);
          response.scheduleTotal = schedule.length;
        }
      }
      if (q.type === "history") {
        const rows = this.repo.history(
            q.accountId,
            asOf,
            q.pageSize + 1,
            q.cursor,
          ),
          page = rows.slice(0, q.pageSize);
        response.history = page.map((r) => this.core.require("balance", r.id));
        const last = page.at(-1);
        response.nextCursor =
          rows.length > q.pageSize && last
            ? encodeCursor(last.reported_as_of, last.id)
            : null;
      }
      if (q.type === "contributions") {
        const rows = this.repo.contributionPage(
            q.accountId,
            asOf,
            q.pageSize + 1,
            q.cursor,
          ),
          page = rows.slice(0, q.pageSize);
        response.contributions = page;
        const last = page.at(-1);
        response.nextCursor =
          rows.length > q.pageSize && last
            ? encodeCursor(last.paidDate ?? last.dueDate, last.id)
            : null;
      }
      if (q.type === "schedule" && chosen.view.rd) {
        const rows = rdSchedule(
            chosen.view.rd,
            asOf,
            selectContributions(
              chosen.view.account,
              allContributions.filter((c) => c.accountId === q.accountId),
              sources,
              asOf,
            ),
          ),
          cursor = decodeCursor(q.cursor),
          start = cursor ? Number(cursor.id) + 1 : 0;
        if (!Number.isSafeInteger(start) || start < 0 || start > rows.length)
          throw new FinanceError("INVALID_RECORD");
        response.schedule = rows.slice(start, start + q.pageSize);
        response.scheduleTotal = rows.length;
        const last = response.schedule.at(-1);
        response.nextCursor =
          start + q.pageSize < rows.length && last
            ? encodeCursor(last.dueDate, String(last.index))
            : null;
      }
    } else if ("pageSize" in q) {
      const cursor = decodeCursor(q.cursor),
        sorted = all.sort((a, b) =>
          a.view.account.id.localeCompare(b.view.account.id),
        ),
        filtered = cursor
          ? sorted.filter((v) => v.view.account.id > cursor.id)
          : sorted;
      response.accounts = filtered.slice(0, q.pageSize).map((v) => v.view);
      const last = response.accounts.at(-1);
      response.nextCursor =
        filtered.length > q.pageSize && last
          ? encodeCursor("", last.account.id)
          : null;
    }
    const ids = new Set<string>();
    for (const v of response.accounts) {
      ids.add(v.account.sourceId);
      v.balance.sourceIds.forEach((id) => ids.add(id));
      if (v.fd) ids.add(v.fd.sourceId);
      if (v.rd) ids.add(v.rd.sourceId);
      for (const s of allSnapshots)
        if (
          s.accountId === v.account.id &&
          s.balanceType === "AVAILABLE" &&
          s.reportedAsOf.slice(0, 10) <= asOf &&
          s.recordedAt <= end
        )
          ids.add(s.sourceId);
      v.restrictions.forEach((r) => ids.add(r.sourceId));
    }
    for (const v of [...response.history, ...response.contributions])
      ids.add(v.sourceId);
    response.lifecycle.forEach((v) => ids.add(v.sourceId));
    response.sources = sources
      .filter((s) => ids.has(s.id))
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
      .slice(0, 100);
    return response;
  }
  private accountExtras(
    response: BankingView,
    value: BankingAccountView,
    end: string,
  ) {
    const account = value.account;
    const rows = this.repo.db
      .prepare(
        "SELECT id,operation,at FROM finance_audit WHERE profile_id=? AND entity_id=? AND at<=? ORDER BY rowid DESC LIMIT 100",
      )
      .all(this.profileId, account.id, end) as {
      id: string;
      operation: string;
      at: string;
    }[];
    response.activity = rows.map((r) => ({
      ...r,
      summary: r.operation
        .replaceAll(".", " ")
        .replaceAll("_", " ")
        .toLowerCase(),
    }));
    const outcomes = this.repo.db
      .prepare(
        "SELECT * FROM banking_lifecycle WHERE profile_id=? AND account_id=? AND effective_date<=? AND recorded_at<=? ORDER BY effective_date DESC,id DESC LIMIT 100",
      )
      .all(this.profileId, account.id, response.asOf, end) as {
      id: string;
      account_id: string;
      kind: string;
      effective_date: string;
      currency: MoneyDTO["currency"];
      payout_minor: string | null;
      destination_account_id: string | null;
      event_id: string | null;
      source_id: string;
      notes: string;
      recorded_at: string;
    }[];
    response.lifecycle = outcomes.map((r) => ({
      id: r.id,
      accountId: r.account_id,
      kind: r.kind,
      effectiveDate: r.effective_date,
      payout:
        r.payout_minor === null
          ? null
          : { currency: r.currency, minor: r.payout_minor },
      destinationAccountId: r.destination_account_id,
      eventId: r.event_id,
      sourceId: r.source_id,
      notes: r.notes,
      recordedAt: r.recorded_at,
    }));
    const ledgerAccounts = this.core
      .list("ledger")
      .filter(
        (l) =>
          l.financialAccountId === account.id &&
          l.isPosition &&
          l.class === "ASSET",
      );
    let ledger: MoneyDTO | null = null;
    if (ledgerAccounts.length) {
      const derived = this.finance.execute("getBalances", {
        asOf: response.asOf,
      }) as { balances: { ledgerAccountId: string; amount: MoneyDTO }[] };
      let sum = Money.fromMinor(account.currency, 0n);
      for (const l of ledgerAccounts) {
        const row = derived.balances.find((b) => b.ledgerAccountId === l.id);
        if (row) sum = sum.add(Money.fromDTO(row.amount));
      }
      ledger = sum.toDTO();
    }
    response.ledgerComparison = {
      coverage: "UNPROVEN",
      ledger,
      reported: value.balance.amount,
      difference:
        ledger && value.balance.amount
          ? Money.fromDTO(value.balance.amount)
              .subtract(Money.fromDTO(ledger))
              .toDTO()
          : null,
    };
  }
  private historicalAccount(
    current: FinancialAccount,
    end: string,
  ): FinancialAccount {
    const rows = this.repo.db
      .prepare(
        "SELECT at,before_data,after_data FROM finance_audit WHERE profile_id=? AND entity_kind='account' AND entity_id=? AND operation IN ('LIFECYCLE','CHANGE_LABEL') ORDER BY rowid",
      )
      .all(this.profileId, current.id) as {
      at: string;
      before_data: string | null;
      after_data: string | null;
    }[];
    let v = current;
    for (const r of rows.toReversed())
      if (r.at > end && r.before_data) {
        const before = JSON.parse(r.before_data) as FinancialAccount;
        v = { ...v, ...before };
      }
    return v;
  }
  private historicalTerms<K extends "fd" | "rd">(
    kind: K,
    id: string,
    end: string,
  ): (K extends "fd" ? FdTerms : RdTerms) | null {
    let v = this.repo.get(kind, id);
    if (!v) return null;
    const rows = this.repo.db
      .prepare(
        "SELECT at,before_data FROM finance_audit WHERE profile_id=? AND entity_kind=? AND entity_id=? ORDER BY rowid DESC",
      )
      .all(this.profileId, "banking." + kind, id) as {
      at: string;
      before_data: string | null;
    }[];
    for (const r of rows)
      if (r.at > end && r.before_data)
        v = JSON.parse(r.before_data) as typeof v;
    return v as K extends "fd" ? FdTerms : RdTerms;
  }
  private historicalRestriction(
    current: Restriction,
    end: string,
  ): Restriction {
    let v = current;
    const rows = this.repo.db
      .prepare(
        "SELECT at,before_data FROM finance_audit WHERE profile_id=? AND entity_kind='banking.restriction' AND entity_id=? ORDER BY rowid DESC",
      )
      .all(this.profileId, current.id) as {
      at: string;
      before_data: string | null;
    }[];
    for (const r of rows)
      if (r.at > end && r.before_data)
        v = JSON.parse(r.before_data) as Restriction;
    return v;
  }
}
