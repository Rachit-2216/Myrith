import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  EyeOff,
  Landmark,
  Plus,
  ShieldCheck,
  Star,
  Wallet,
} from "lucide-react";
import {
  INSTITUTION_CATALOG,
  institutionInitials,
  scheduledMaturity,
  depositRestrictionSummary,
  type Institution,
  type BankingCommand,
} from "@myrith/banking";
import { type BalanceSnapshot, type MoneyDTO } from "@myrith/finance-core";
import type { BankingAccountView } from "../../shared/banking-view";
import { PageShell } from "../components/Page";
import {
  Badge,
  Button,
  DateInput,
  Drawer,
  EmptyState,
  FilterBar,
  LoadingState,
  SearchInput,
  Select,
  SurfacePanel,
  Tabs,
} from "../components/ui";
import { BankingEditor, type EditorMode } from "./Editor";
import { businessToday, labelText, moneyText } from "./format";
import { useBanking } from "./useBanking";
import "./banking.css";
function Metric({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: MoneyDTO | null;
  note: string;
  icon: typeof Landmark;
}) {
  return (
    <SurfacePanel className="banking-metric">
      <div className="banking-metric-label">
        <span>{label}</span>
        <Icon size={16} />
      </div>
      <strong>{moneyText(value)}</strong>
      <small>{note}</small>
    </SurfacePanel>
  );
}
function Observations({ history }: { history: readonly BalanceSnapshot[] }) {
  const values = history
    .filter(
      (h) => h.reportedMoney !== null && h.balanceType === "CURRENT_REPORTED",
    )
    .slice(0, 25)
    .reverse();
  const amounts = values.map((h) => BigInt(h.reportedMoney!.minor));
  const maximum = amounts.reduce((a, b) => (a > b ? a : b), 0n),
    minimum = amounts.reduce((a, b) => (a < b ? a : b), amounts[0] ?? 0n),
    range = maximum - minimum || 1n;
  const points = amounts.map((n, i) => ({
    x: 20 + (i * 460) / Math.max(1, amounts.length - 1),
    y: 110 - Number(((n - minimum) * 80n) / range),
  }));
  return (
    <div className="banking-observations">
      {values.length > 0 && (
        <svg
          viewBox="0 0 500 140"
          role="img"
          aria-label="Recorded balance observations, exact values in the table below"
        >
          <line
            x1="20"
            x2="480"
            y1="110"
            y2="110"
            className="banking-chart-grid"
          />
          {points.map((p, i) => (
            <circle key={values[i]!.id} cx={p.x} cy={p.y} r="4">
              <title>
                {values[i]!.reportedAsOf}: {moneyText(values[i]!.reportedMoney)}
              </title>
            </circle>
          ))}
        </svg>
      )}
      <div className="banking-table-scroll">
        <table className="banking-table">
          <caption>
            Recorded balances · observation order, without inferred transactions
          </caption>
          <thead>
            <tr>
              <th>Observed</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Evidence</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.id}>
                <td>{h.reportedAsOf}</td>
                <td>{labelText(h.balanceType)}</td>
                <td>{moneyText(h.reportedMoney)}</td>
                <td>
                  {h.supersedesId ? "Correction · " : ""}
                  {labelText(h.acceptance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {history.length === 0 && (
          <p className="banking-muted">
            No balance observations on or before this date.
          </p>
        )}
      </div>
    </div>
  );
}
function AccountCard({
  value,
  onOpen,
}: {
  value: BankingAccountView;
  onOpen: () => void;
}) {
  const term = value.fd ?? value.rd;
  return (
    <button className="banking-account-card" onClick={onOpen}>
      <div className="banking-card-top">
        <span className="banking-product-icon">
          {term ? <Wallet size={18} /> : <Landmark size={18} />}
        </span>
        <span className="banking-card-kind">
          {labelText(value.metadata.product)}
        </span>
        {value.metadata.favorite && <Star size={14} aria-label="Favorite" />}
        {value.metadata.hidden && <EyeOff size={14} aria-label="Hidden" />}
        <ChevronRight size={17} />
      </div>
      <h3>{value.metadata.nickname || value.account.label}</h3>
      <span className="banking-masked">
        {value.metadata.maskedReference || "No account reference recorded"} ·{" "}
        {labelText(value.account.status)}
      </span>
      <strong className="banking-card-amount">
        {moneyText(value.balance.amount)}
      </strong>
      <div className="banking-card-bottom">
        <span>
          <i data-state={value.balance.state} />
          {labelText(value.balance.state)}
          {value.balance.observedDate ? ` · ${value.balance.observedDate}` : ""}
        </span>
        <span>
          {value.ownership.length > 1
            ? "Joint"
            : value.ownership.length === 1
              ? "Individual"
              : "Ownership unknown"}
        </span>
      </div>
      {value.contributed && (
        <small className="banking-muted">
          Observed RD principal · current interest unknown
        </small>
      )}
    </button>
  );
}
function TermDetails({
  value,
  asOf,
}: {
  value: BankingAccountView;
  asOf: string;
}) {
  const terms = value.fd ?? value.rd;
  if (!terms) return null;
  const maturity = scheduledMaturity(terms, asOf),
    pledge = depositRestrictionSummary(
      value.account,
      value.balance.amount,
      value.restrictions,
      asOf,
    );
  const moneyKeys = [
    "principal",
    "installment",
    "maturityAmount",
    "accruedInterest",
  ];
  return (
    <>
      <div className="banking-callout">
        <p>
          Recorded lien: {moneyText(pledge.recordedLien)} · unpledged recorded
          value: {moneyText(pledge.unpledged)}. Immediate availability is not
          determined.
        </p>
        <Badge tone={maturity.state === "REACHED" ? "warning" : "neutral"}>
          {maturity.state === "REACHED"
            ? "Contractual date reached"
            : maturity.state === "UPCOMING"
              ? "Contractual maturity ahead"
              : "Maturity date unknown"}
        </Badge>
        <p>
          {maturity.state === "REACHED"
            ? "A reached date does not confirm payout, closure or renewal. Record the observed outcome."
            : "Contract terms describe the deposit. No estimated maturity return is included in current assets."}
        </p>
      </div>
      <dl className="banking-detail-grid">
        {Object.entries(terms)
          .filter(
            ([key]) =>
              ![
                "profileId",
                "accountId",
                "sourceId",
                "revision",
                "fundingAccountId",
                "payoutAccountId",
              ].includes(key),
          )
          .map(([key, val]) => (
            <div key={key}>
              <dt>{labelText(key.replace(/([A-Z])/g, " $1"))}</dt>
              <dd>
                {val === null
                  ? "Not recorded"
                  : moneyKeys.includes(key)
                    ? moneyText(val as MoneyDTO)
                    : typeof val === "string"
                      ? labelText(val)
                      : String(val)}
              </dd>
            </div>
          ))}
      </dl>
    </>
  );
}
export default function BankingWorkspace() {
  const bank = useBanking();
  const [search, setSearch] = useState(""),
    [product, setProduct] = useState("ALL"),
    [owner, setOwner] = useState("ALL"),
    [currency, setCurrency] = useState("INR"),
    [showHidden, setShowHidden] = useState("NO"),
    [sort, setSort] = useState("ORDER");
  const [institutionEdit, setInstitutionEdit] = useState<Institution | null>(
    null,
  );
  const [editor, setEditor] = useState<EditorMode | null>(null),
    [tab, setTab] = useState("overview"),
    [manage, setManage] = useState(false),
    [confirmation, setConfirmation] = useState<BankingCommand | null>(null),
    [confirmText, setConfirmText] = useState("");
  const view = bank.view,
    detail = bank.detail,
    selected = detail?.accounts[0];
  const filtered =
    view?.accounts
      .filter(
        (a) =>
          (product === "ALL" || a.metadata.product === product) &&
          (owner === "ALL" || a.ownership.some((o) => o.ownerId === owner)) &&
          (showHidden === "YES" || !a.metadata.hidden) &&
          a.account.currency === currency &&
          `${a.account.label} ${a.metadata.nickname ?? ""} ${a.institution.name} ${a.metadata.maskedReference ?? ""}`
            .toLocaleLowerCase()
            .includes(search.toLocaleLowerCase()),
      )
      .sort((a, b) =>
        sort === "NAME"
          ? a.account.label.localeCompare(b.account.label)
          : sort === "FAVORITES"
            ? Number(b.metadata.favorite) - Number(a.metadata.favorite) ||
              a.metadata.displayOrder - b.metadata.displayOrder
            : a.metadata.displayOrder - b.metadata.displayOrder,
      ) ?? [];
  const total = view?.totals.find((t) => t.currency === currency),
    currencies = [
      ...new Set(["INR", ...(view?.totals.map((t) => t.currency) ?? [])]),
    ];
  function open(value: BankingAccountView) {
    bank.setSelected(value.account.id);
    setTab("overview");
  }
  function confirm(command: BankingCommand, text: string) {
    setConfirmation(command);
    setConfirmText(text);
  }
  const mutationsDisabled = bank.busy || bank.asOf !== businessToday(),
    recordDisabled = mutationsDisabled || selected?.account.status !== "ACTIVE";
  const actionButtons = (
    <>
      <Button
        onClick={() => {
          bank.setSelected(null);
          setManage(true);
        }}
      >
        Institutions & owners
      </Button>
      <Button
        variant="primary"
        onClick={() => {
          bank.setSelected(null);
          setEditor("account");
        }}
        disabled={
          mutationsDisabled ||
          !view?.institutions.some((i) => i.status === "ACTIVE")
        }
      >
        <Plus size={15} />
        Add account
      </Button>
    </>
  );
  const edit = (mode: EditorMode) => setEditor(mode);
  return (
    <PageShell
      always
      title="Banking"
      eyebrow="Accounts & liquidity"
      description="Your accounts, deposits and the money you can actually use."
      action={actionButtons}
    >
      <div className="banking-workspace">
        {!bank.personal && (
          <div className="banking-demo">
            <Badge tone="accent">Fictional Demo</Badge>
            <span>
              Try every workflow. Demo changes are temporary and separate from
              your Personal vault.
            </span>
          </div>
        )}
        {bank.error && (
          <div className="banking-error" role="alert">
            <span>{bank.error}</span>
            <Button onClick={bank.retry}>Retry loading</Button>
          </div>
        )}
        <div className="banking-context">
          <p>
            <ShieldCheck size={15} />
            {bank.personal ? "Encrypted on this device" : "Synthetic workspace"}
            <span>·</span>Recorded observations, with source context
          </p>
          <label className="banking-asof">
            <span>As of</span>
            <DateInput
              label="Banking as-of date"
              value={bank.asOf}
              max={businessToday()}
              onChange={(e) => {
                if (e.target.value) bank.setAsOf(e.target.value);
              }}
            />
          </label>
        </div>
        {bank.asOf !== businessToday() && (
          <div className="banking-callout">
            Historical view · balances and ownership are selected through this
            date. Management labels reflect the latest record. Return to today
            to make changes.
          </div>
        )}
        {bank.loading ? (
          <LoadingState label="Opening Banking records" />
        ) : (
          view && (
            <>
              <div className="banking-metrics">
                <Metric
                  icon={Landmark}
                  label="Recorded bank assets"
                  value={total?.knownAccountCount ? total.knownAssets : null}
                  note={
                    total?.partial
                      ? "Known subtotal · coverage needs review"
                      : "Banking accounts only · recorded values"
                  }
                />
                <Metric
                  icon={ArrowDownLeft}
                  label="Recorded available cash"
                  value={
                    total?.availableAccountCount ? total.knownAvailable : null
                  }
                  note="Known demand-account availability · no assumed FD access"
                />
                <Metric
                  icon={Wallet}
                  label="Earmarked"
                  value={total?.knownEarmarked ?? null}
                  note="Your allocations · still part of bank assets"
                />
                <Metric
                  icon={ArrowUpRight}
                  label="Unallocated available"
                  value={
                    total?.unallocatedAccountCount
                      ? total.knownUnallocated
                      : null
                  }
                  note="Known availability after applicable restrictions and earmarks"
                />
              </div>
              <div className="banking-coverage">
                <div>
                  <Badge tone={total?.partial ? "warning" : "positive"}>
                    {total?.partial
                      ? "Partial source coverage"
                      : "Source-aware totals"}
                  </Badge>
                  <span>
                    {view.totalAccounts} tracked{" "}
                    {view.totalAccounts === 1 ? "account" : "accounts"} · values
                    may have different observation dates
                  </span>
                </div>
                <Select
                  label="Totals currency"
                  value={currency}
                  onChange={setCurrency}
                  options={currencies.map((value) => ({ value, label: value }))}
                />
              </div>
              {!!total?.flags.length && (
                <p className="banking-muted">
                  {total.flags.map(labelText).join(" · ")}
                </p>
              )}
              <FilterBar>
                <SearchInput
                  label="Search bank accounts"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <Select
                  label="Product filter"
                  value={product}
                  onChange={setProduct}
                  options={[
                    { value: "ALL", label: "All products" },
                    ...[
                      "SAVINGS",
                      "CURRENT",
                      "SALARY",
                      "FIXED_DEPOSIT",
                      "RECURRING_DEPOSIT",
                      "OTHER_DEMAND",
                      "OTHER_TERM",
                    ].map((value) => ({ value, label: labelText(value) })),
                  ]}
                />
                <Select
                  label="Owner filter"
                  value={owner}
                  onChange={setOwner}
                  options={[
                    { value: "ALL", label: "All owners" },
                    ...view.owners.map((o) => ({
                      value: o.id,
                      label: o.label,
                    })),
                  ]}
                />
                <Select
                  label="Account scope"
                  value={bank.scope}
                  onChange={(v) => bank.setScope(v as typeof bank.scope)}
                  options={[
                    { value: "TRACKED", label: "Tracked & archived" },
                    { value: "CLOSED", label: "Closed accounts" },
                    { value: "ALL", label: "All accounts" },
                  ]}
                />
                <Select
                  label="Hidden accounts"
                  value={showHidden}
                  onChange={setShowHidden}
                  options={[
                    { value: "NO", label: "Hide hidden accounts" },
                    { value: "YES", label: "Include hidden accounts" },
                  ]}
                />
                <Select
                  label="Account sort"
                  value={sort}
                  onChange={setSort}
                  options={[
                    { value: "ORDER", label: "Display order" },
                    { value: "NAME", label: "Account name" },
                    { value: "FAVORITES", label: "Favorites first" },
                  ]}
                />
              </FilterBar>
              {view.totalAccounts === 0 ? (
                <EmptyState
                  title="Give your money a home"
                  description="Add an institution, then record an account or deposit. Your vault begins with your own observations."
                  action={
                    <Button onClick={() => setEditor("institution")}>
                      <Plus size={15} />
                      Add institution
                    </Button>
                  }
                />
              ) : filtered.length === 0 ? (
                <EmptyState
                  title="No matching accounts"
                  description="Try another currency or filter, or include hidden accounts. Filters do not change the totals."
                />
              ) : (
                view.institutions.map((institution) => {
                  const accounts = filtered.filter(
                    (a) => a.metadata.institutionId === institution.id,
                  );
                  if (!accounts.length) return null;
                  return (
                    <section
                      className="banking-institution"
                      key={institution.id}
                    >
                      <header>
                        <span className="banking-initials">
                          {institutionInitials(institution.name)}
                        </span>
                        <div>
                          <h2>{institution.name}</h2>
                          <p>
                            {accounts.length}{" "}
                            {accounts.length === 1 ? "account" : "accounts"} in
                            this view · {institution.country}
                          </p>
                        </div>
                        {institution.status === "ARCHIVED" && (
                          <Badge>Archived institution</Badge>
                        )}
                      </header>
                      <div className="banking-account-grid">
                        {accounts.map((a) => (
                          <AccountCard
                            key={a.account.id}
                            value={a}
                            onOpen={() => open(a)}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })
              )}
              {view.nextCursor && (
                <Button busy={bank.busy} onClick={() => void bank.more()}>
                  Load more accounts
                </Button>
              )}
              <div className="banking-bottom-grid">
                <SurfacePanel className="banking-education">
                  <p className="eyebrow">Ownership, without double counting</p>
                  <h2>One asset. Each person’s share.</h2>
                  <p>
                    Banking totals count an account once. Attribution below
                    divides the recorded subtotal using known beneficial shares;
                    unknown shares remain unallocated.
                  </p>
                  <dl>
                    {total?.owners.map((o) => (
                      <div key={o.ownerId}>
                        <dt>
                          {view.owners.find((v) => v.id === o.ownerId)?.label ??
                            "Owner"}
                        </dt>
                        <dd>{moneyText(o.amount)}</dd>
                      </div>
                    ))}
                  </dl>
                </SurfacePanel>
                <SurfacePanel className="banking-education">
                  <p className="eyebrow">Deposit protection</p>
                  <h2>Coverage depends on more than an account.</h2>
                  <p>
                    DICGC protection depends on the bank, depositor capacity and
                    applicable conditions. Accounts and deposits may be grouped;
                    a balance here does not establish insured coverage.
                  </p>
                  <Badge>Coverage not determined</Badge>
                  <p className="banking-muted">
                    Official reference: dicgc.org.in/FAQs · checked 16 Nov 2026.
                    Review eligibility and terms directly with DICGC.
                  </p>
                </SurfacePanel>
              </div>
            </>
          )
        )}
      </div>
      <Drawer
        open={bank.selected !== null}
        onOpenChange={(open) => {
          if (!open) {
            bank.setSelected(null);
            setEditor(null);
          }
        }}
        title={selected?.account.label ?? "Account details"}
        description={
          selected
            ? `${selected.institution.name} · ${selected.account.currency} · ${labelText(selected.metadata.product)}`
            : "Loading local account details"
        }
      >
        {!selected || !detail ? (
          <LoadingState />
        ) : (
          <div className="banking-details">
            <div className="banking-detail-hero">
              <div>
                <p className="eyebrow">
                  {selected.balance.flags.includes(
                    "OBSERVED_CONTRIBUTIONS_ONLY",
                  )
                    ? "Observed contribution principal"
                    : selected.balance.flags.includes("RECORDED_PRINCIPAL_ONLY")
                      ? "Recorded deposit principal"
                      : "Last recorded balance"}
                </p>
                <strong>{moneyText(selected.balance.amount)}</strong>
                <p>
                  {labelText(selected.balance.state)} ·{" "}
                  {selected.balance.observedDate ?? "No observation date"}
                </p>
              </div>
              <Badge tone="accent">User recorded</Badge>
            </div>
            <div className="banking-detail-actions">
              <Button onClick={() => edit("balance")} disabled={recordDisabled}>
                Record balance
              </Button>
              <Button onClick={() => edit("edit")} disabled={recordDisabled}>
                Edit details
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  confirm(
                    {
                      type: "account.lifecycle",
                      operationId: crypto.randomUUID(),
                      accountId: selected.account.id,
                      expectedRevision: selected.metadata.revision,
                      status:
                        selected.account.status === "ARCHIVED"
                          ? "ACTIVE"
                          : "ARCHIVED",
                    },
                    selected.account.status === "ARCHIVED"
                      ? "Restore this account to the active list?"
                      : "Archive this account? Its recorded assets stay in tracked totals.",
                  )
                }
                disabled={
                  mutationsDisabled || selected.account.status === "CLOSED"
                }
              >
                {selected.account.status === "ARCHIVED" ? "Restore" : "Archive"}
              </Button>
            </div>
            <Tabs
              label="Account details"
              value={tab}
              onChange={(v) => {
                setTab(v);
                if (v === "balances") void bank.pageDetails("history", null);
                if (v === "contributions")
                  void bank.pageDetails("contributions", null);
                if (v === "schedule") void bank.pageDetails("schedule", null);
              }}
              options={[
                { value: "overview", label: "Overview" },
                { value: "balances", label: "Balances" },
                ...(selected.fd || selected.rd
                  ? [{ value: "deposit", label: "Deposit terms" }]
                  : []),
                ...(selected.rd
                  ? [
                      { value: "contributions", label: "Contributions" },
                      { value: "schedule", label: "Schedule" },
                    ]
                  : []),
                { value: "liquidity", label: "Liquidity" },
                { value: "ownership", label: "Ownership" },
                { value: "sources", label: "Sources" },
                { value: "activity", label: "Activity" },
              ]}
            />
            {tab === "overview" && (
              <>
                <dl className="banking-detail-grid">
                  <div>
                    <dt>Product</dt>
                    <dd>{labelText(selected.metadata.product)}</dd>
                  </div>
                  <div>
                    <dt>Classification</dt>
                    <dd>{labelText(selected.metadata.regulatory)}</dd>
                  </div>
                  <div>
                    <dt>Account reference</dt>
                    <dd>
                      {selected.metadata.maskedReference ?? "Not recorded"}
                    </dd>
                  </div>
                  <div>
                    <dt>Opened</dt>
                    <dd>{selected.metadata.openedDate ?? "Not recorded"}</dd>
                  </div>
                  <div>
                    <dt>Branch</dt>
                    <dd>{selected.metadata.branch ?? "Not recorded"}</dd>
                  </div>
                  <div>
                    <dt>IFSC</dt>
                    <dd>{selected.metadata.ifsc ?? "Not recorded"}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{labelText(selected.account.status)}</dd>
                  </div>
                  <div>
                    <dt>Freshness policy</dt>
                    <dd>{selected.metadata.freshnessDays} days</dd>
                  </div>
                </dl>
                <p className="banking-muted">
                  Regulatory labels are recordkeeping metadata, not a
                  confirmation of eligibility. Matching masked suffixes never
                  merge account identities.
                </p>
                {!selected.fd && !selected.rd && (
                  <Button
                    variant="danger"
                    disabled={
                      mutationsDisabled || selected.account.status === "CLOSED"
                    }
                    onClick={() =>
                      confirm(
                        {
                          type: "account.lifecycle",
                          operationId: crypto.randomUUID(),
                          accountId: selected.account.id,
                          expectedRevision: selected.metadata.revision,
                          status: "CLOSED",
                        },
                        "Close this account in your records? It leaves tracked current totals and remains available in the closed-account view. No balance or transaction is altered.",
                      )
                    }
                  >
                    Mark account closed
                  </Button>
                )}
              </>
            )}
            {tab === "balances" && (
              <>
                <Observations history={detail.history} />
                {detail.nextCursor && (
                  <Button
                    onClick={() =>
                      void bank.pageDetails("history", detail.nextCursor)
                    }
                  >
                    Next observations
                  </Button>
                )}
                {detail.ledgerComparison && (
                  <div className="banking-callout">
                    <strong>Ledger comparison · coverage unproven</strong>
                    <p>
                      Derived ledger:{" "}
                      {moneyText(detail.ledgerComparison.ledger)} · reported:{" "}
                      {moneyText(detail.ledgerComparison.reported)} ·
                      difference:{" "}
                      {moneyText(detail.ledgerComparison.difference)}. An
                      observation date alone does not prove a complete
                      transaction period. No balancing entry is created.
                    </p>
                  </div>
                )}
                <p className="banking-muted">
                  A balance is an observation, not a ledger posting. Manual
                  bank-app entries are not a verified bank connection.
                </p>
              </>
            )}
            {tab === "deposit" && (
              <>
                <TermDetails value={selected} asOf={bank.asOf} />
                <div className="banking-detail-actions">
                  <Button
                    disabled={recordDisabled}
                    onClick={() => edit(selected.fd ? "fd" : "rd")}
                  >
                    Edit recorded terms
                  </Button>
                  <Button
                    disabled={recordDisabled}
                    onClick={() => edit("lifecycle")}
                  >
                    Record outcome
                  </Button>
                </div>
              </>
            )}
            {tab === "contributions" && (
              <>
                <div className="banking-detail-actions">
                  <Button
                    disabled={recordDisabled}
                    onClick={() => edit("contribution")}
                  >
                    Record installment observation
                  </Button>
                </div>
                <p>
                  Observed contributed principal:{" "}
                  <strong>{moneyText(selected.contributed)}</strong>. Planned
                  installments and unconfirmed interest are excluded.
                </p>
                <div className="banking-table-scroll">
                  <table className="banking-table">
                    <thead>
                      <tr>
                        <th>Due</th>
                        <th>Observed payment</th>
                        <th>Amount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.contributions.map((c) => (
                        <tr key={c.id}>
                          <td>{c.dueDate}</td>
                          <td>{c.paidDate ?? "—"}</td>
                          <td>{moneyText(c.amount)}</td>
                          <td>
                            {labelText(c.status)}
                            {c.supersedesId ? " · correction" : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {detail.nextCursor && (
                  <Button
                    onClick={() =>
                      void bank.pageDetails("contributions", detail.nextCursor)
                    }
                  >
                    Next contributions
                  </Button>
                )}
              </>
            )}
            {tab === "schedule" && (
              <>
                <p>
                  Contractual schedule · {detail.scheduleTotal} installments.
                  Overdue means a scheduled date has passed without a recorded
                  payment; it does not confirm a missed bank payment.
                </p>
                <div className="banking-table-scroll">
                  <table className="banking-table">
                    <thead>
                      <tr>
                        <th>Due</th>
                        <th>Contractual</th>
                        <th>Observed</th>
                        <th>Record state</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.schedule.map((c) => (
                        <tr key={c.index}>
                          <td>{c.dueDate}</td>
                          <td>{moneyText(c.contractualAmount)}</td>
                          <td>{moneyText(c.observedAmount)}</td>
                          <td>{labelText(c.state)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {detail.nextCursor && (
                  <Button
                    onClick={() =>
                      void bank.pageDetails("schedule", detail.nextCursor)
                    }
                  >
                    Next scheduled installments
                  </Button>
                )}
              </>
            )}
            {tab === "liquidity" && (
              <>
                <dl className="banking-detail-grid">
                  <div>
                    <dt>Reported available</dt>
                    <dd>{moneyText(selected.available.amount)}</dd>
                  </div>
                  <div>
                    <dt>Earmarked</dt>
                    <dd>{moneyText(selected.liquidity.earmarked)}</dd>
                  </div>
                  <div>
                    <dt>Unallocated available</dt>
                    <dd>{moneyText(selected.liquidity.unallocated)}</dd>
                  </div>
                </dl>
                {selected.liquidity.flags.map((flag) => (
                  <Badge key={flag} tone="warning">
                    {labelText(flag)}
                  </Badge>
                ))}
                <p>
                  Holds already reflected in available funds are not subtracted
                  again. A deposit lien leaves the asset in place; an unpledged
                  remainder is not guaranteed immediate cash.
                </p>
                <div className="banking-detail-actions">
                  <Button
                    disabled={recordDisabled}
                    onClick={() => edit("restriction")}
                  >
                    Record restriction
                  </Button>
                  <Button
                    disabled={recordDisabled}
                    onClick={() => edit("allocation")}
                  >
                    Set money aside
                  </Button>
                </div>
                <h3>Restrictions</h3>
                {selected.restrictions.length === 0 ? (
                  <p className="banking-muted">
                    None recorded · this does not certify unrestricted access.
                  </p>
                ) : (
                  selected.restrictions.map((r) => (
                    <div className="banking-detail-row" key={r.id}>
                      <div>
                        <strong>
                          {labelText(r.kind)} ·{" "}
                          {r.extent === "AMOUNT"
                            ? moneyText(r.amount)
                            : labelText(r.extent)}
                        </strong>
                        <p>
                          {labelText(r.availability)} in available balance ·{" "}
                          {r.effectiveDate}
                          {r.releaseDate ? ` · released ${r.releaseDate}` : ""}
                        </p>
                      </div>
                      {!r.releaseDate && (
                        <Button
                          disabled={recordDisabled}
                          onClick={() =>
                            confirm(
                              {
                                type: "restriction.release",
                                operationId: crypto.randomUUID(),
                                restrictionId: r.id,
                                expectedRevision: r.revision,
                                releaseDate: businessToday(),
                                source: "USER_ENTRY",
                              },
                              "Record that this restriction was released today? Existing observation history is retained.",
                            )
                          }
                        >
                          Record release
                        </Button>
                      )}
                    </div>
                  ))
                )}
                <h3>Earmarks</h3>
                {selected.allocations.map((a) => (
                  <div className="banking-detail-row" key={a.id}>
                    <div>
                      <strong>
                        {a.purpose} · {moneyText(a.amount)}
                      </strong>
                      <p>{labelText(a.status)}</p>
                    </div>
                    {["PLANNED", "EARMARKED", "COMMITTED"].includes(
                      a.status,
                    ) && (
                      <Button
                        disabled={recordDisabled}
                        onClick={() =>
                          confirm(
                            {
                              type: "allocation.release",
                              operationId: crypto.randomUUID(),
                              allocationId: a.id,
                            },
                            "Release this earmark? This changes your allocation, without moving money.",
                          )
                        }
                      >
                        Release
                      </Button>
                    )}
                  </div>
                ))}
              </>
            )}
            {tab === "ownership" && (
              <>
                <p>
                  Shares attribute the recorded asset. They do not create
                  additional balances.
                </p>
                {selected.ownership.length === 0 ? (
                  <p>Ownership not recorded.</p>
                ) : (
                  selected.ownership.map((o) => (
                    <div className="banking-detail-row" key={o.ownerId}>
                      <strong>
                        {detail.owners.find((owner) => owner.id === o.ownerId)
                          ?.label ?? "Owner"}
                      </strong>
                      <span>
                        {o.share === null
                          ? "Share unknown"
                          : `${o.share} of asset`}{" "}
                        · {labelText(o.role)}
                      </span>
                    </div>
                  ))
                )}
                <Button
                  disabled={recordDisabled}
                  onClick={() => edit("ownership")}
                >
                  Edit ownership
                </Button>
              </>
            )}
            {tab === "activity" && (
              <>
                <h3>Account activity</h3>
                {detail.activity.map((a) => (
                  <div className="banking-detail-row" key={a.id}>
                    <strong>{labelText(a.summary)}</strong>
                    <span>{a.at}</span>
                  </div>
                ))}
                <h3>Recorded deposit outcomes</h3>
                {detail.lifecycle.map((l) => (
                  <div className="banking-detail-row" key={l.id}>
                    <div>
                      <strong>
                        {labelText(l.kind)} · {l.effectiveDate}
                      </strong>
                      <p>
                        {l.notes || "No additional note"} · observed payout{" "}
                        {moneyText(l.payout)}
                      </p>
                    </div>
                  </div>
                ))}
                <p>
                  Latest 100 account changes. Balance and contribution histories
                  have separate dated pages.
                </p>
              </>
            )}
            {tab === "sources" && (
              <>
                <p>
                  All entries in this workflow are user-recorded. Copying from
                  an official bank app does not create a verified connector.
                </p>
                {detail.sources.map((s) => (
                  <article className="banking-source" key={s.id}>
                    <Badge>{labelText(s.sourceType)}</Badge>
                    <h3>{s.description}</h3>
                    <dl>
                      <div>
                        <dt>Observed</dt>
                        <dd>
                          {s.observedDate ?? s.observedAt ?? "Not recorded"}
                        </dd>
                      </div>
                      <div>
                        <dt>Recorded</dt>
                        <dd>{s.recordedAt}</dd>
                      </div>
                      <div>
                        <dt>Verification</dt>
                        <dd>{labelText(s.verification)}</dd>
                      </div>
                      <div>
                        <dt>Coverage</dt>
                        <dd>{labelText(s.coverage)}</dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </>
            )}
          </div>
        )}
      </Drawer>
      <Drawer
        open={manage}
        onOpenChange={setManage}
        title="Institutions & owners"
        description="Local identities for your Banking records. Catalog names do not imply a connection."
      >
        <div className="banking-detail-actions">
          <Button onClick={() => setEditor("institution")}>
            Add institution
          </Button>
          <Button onClick={() => setEditor("owner")}>Add owner</Button>
        </div>
        <h3>Your institutions</h3>
        {view?.institutions.map((i) => (
          <div className="banking-detail-row" key={i.id}>
            <div>
              <strong>{i.name}</strong>
              <p>
                {i.country} · {labelText(i.status)}
              </p>
            </div>
            <Button
              disabled={mutationsDisabled}
              onClick={() => {
                setInstitutionEdit(i);
                setEditor("institutionEdit");
              }}
            >
              Edit
            </Button>
            <Button
              disabled={mutationsDisabled}
              onClick={() =>
                confirm(
                  {
                    type: "institution.update",
                    operationId: crypto.randomUUID(),
                    institutionId: i.id,
                    expectedRevision: i.revision,
                    catalogId: i.catalogId,
                    name: i.name,
                    country: i.country,
                    category: i.category,
                    status: i.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE",
                  },
                  `${i.status === "ACTIVE" ? "Archive" : "Restore"} ${i.name}? Existing accounts remain distinct and keep their values.`,
                )
              }
            >
              {i.status === "ACTIVE" ? "Archive" : "Restore"}
            </Button>
          </div>
        ))}
        <h3>Offline bank catalog</h3>
        <div className="banking-catalog">
          {INSTITUTION_CATALOG.map((i) => (
            <Button
              key={i.id}
              disabled={mutationsDisabled}
              onClick={() =>
                confirm(
                  {
                    type: "institution.create",
                    operationId: crypto.randomUUID(),
                    catalogId: i.id,
                    name: i.name,
                    country: i.country,
                    category: i.category,
                  },
                  `Add ${i.name} to this local workspace? This does not connect to the bank.`,
                )
              }
            >
              {i.name}
              <Plus size={12} />
            </Button>
          ))}
        </div>
        <h3>Owners</h3>
        {view?.owners.map((o) => (
          <div className="banking-detail-row" key={o.id}>
            <strong>{o.label}</strong>
            <span>{labelText(o.kind)}</span>
          </div>
        ))}
      </Drawer>
      {editor && view && (
        <BankingEditor
          key={`${editor}:${selected?.account.id ?? "new"}`}
          {...(institutionEdit && editor === "institutionEdit"
            ? { institution: institutionEdit }
            : {})}
          mode={editor}
          view={
            selected && detail
              ? {
                  ...view,
                  ...detail,
                  institutions: view.institutions,
                  accounts: view.accounts,
                }
              : view
          }
          {...(selected ? { account: selected } : {})}
          onClose={() => setEditor(null)}
          onSave={bank.save}
        />
      )}
      <Drawer
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open) setConfirmation(null);
        }}
        title="Review change"
        description={confirmText}
      >
        <p>
          Only local records change. No bank instruction or money movement is
          sent.
        </p>
        <div className="banking-detail-actions">
          <Button onClick={() => setConfirmation(null)}>Cancel</Button>
          <Button
            variant="primary"
            busy={bank.busy}
            onClick={() => {
              if (confirmation)
                void bank.save(confirmation).then((ok) => {
                  if (ok) setConfirmation(null);
                });
            }}
          >
            Confirm change
          </Button>
        </div>
      </Drawer>
    </PageShell>
  );
}
