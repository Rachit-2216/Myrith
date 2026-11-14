import { useMemo, useState } from "react";
import { createDemoTableSample } from "../data/demo";
import { WorkspaceAccessBoundary } from "../components/WorkspaceAccessBoundary";
import { PageShell } from "../components/Page";
import {
  AlertDialog,
  Badge,
  Button,
  Card,
  Checkbox,
  Combobox,
  ConfirmationDialog,
  ContextMenu,
  CurrencyInput,
  DateInput,
  DetailsPanel,
  Dialog,
  Divider,
  Drawer,
  DropdownMenu,
  EmptyState,
  ErrorState,
  FilterBar,
  FinancialDataTable,
  FormField,
  IconButton,
  LoadingState,
  NumberInput,
  Popover,
  RadioGroup,
  ScrollArea,
  SearchInput,
  SectionHeader,
  SegmentedControl,
  Select,
  Separator,
  Skeleton,
  SplitView,
  StatusBadge,
  SurfacePanel,
  Switch,
  Tabs,
  Textarea,
  TextInput,
  Tooltip,
  ValidationMessage,
} from "../components/ui";
import {
  AllocationLegend,
  CurrencyDisplay,
  DataFreshnessIndicator,
  FinancialMetric,
  PaymentStatusIndicator,
  PercentageDisplay,
  RewardWalletPreview,
  SourceEvidenceHint,
  SourceStatus,
  TransactionCategoryBadge,
} from "../components/financial";
import { Chart } from "../components/charts";
import { useWorkspace } from "../state/Workspace";
import { X } from "lucide-react";
export default function Showcase() {
  const { data, notify } = useWorkspace();
  const [overlay, setOverlay] = useState("");
  const [tab, setTab] = useState("one");
  const [checked, setChecked] = useState(true);
  const [text, setText] = useState("");
  const [choice, setChoice] = useState("one");
  const [largeSample, setLargeSample] = useState(false);
  const tableRows = useMemo(
    () => (largeSample ? createDemoTableSample(1000) : data.accounts),
    [largeSample, data.accounts],
  );
  const actions = [
    {
      id: "notify",
      label: "Show interface feedback",
      onAction: () => notify("Component showcase feedback."),
    },
  ];
  return (
    <PageShell
      title="Component showcase"
      eyebrow="Internal development surface"
      description="Visual and keyboard contracts for the shared interface library."
      always
    >
      <div className="showcase-grid">
        <SurfacePanel>
          <SectionHeader title="Typography & tokens" />
          <h1>Financial clarity.</h1>
          <h2>One considered system</h2>
          <h3>Readable at every density</h3>
          <p className="muted">Body copy with quiet emphasis.</p>
          <div className="row mt-4">
            {[
              "bg",
              "surface",
              "accent",
              "jade",
              "coral",
              "positive",
              "negative",
            ].map((token) => (
              <div key={token}>
                <div
                  className="showcase-swatch"
                  style={{ background: `var(--${token})` }}
                />
                <small>{token}</small>
              </div>
            ))}
          </div>
          <Divider />
          <Badge>Neutral</Badge>{" "}
          <StatusBadge tone="positive">Ready</StatusBadge>{" "}
          <Badge tone="warning">Review</Badge>{" "}
          <Badge tone="negative">Error</Badge>
        </SurfacePanel>
        <Card>
          <SectionHeader title="Actions & navigation" />
          <div className="row wrap">
            <Button
              variant="primary"
              onClick={() => notify("Primary action exercised.")}
            >
              Primary
            </Button>
            <Button onClick={() => notify("Secondary action exercised.")}>
              Secondary
            </Button>
            <Button busy>Loading</Button>
            <Tooltip label="A named icon action">
              <button
                className="button icon-button"
                aria-label="Icon example"
                onClick={() => notify("Icon action exercised.")}
              >
                <X size={16} />
              </button>
            </Tooltip>
            <IconButton
              label="Close example"
              onClick={() => notify("Icon action exercised.")}
            >
              <X size={16} />
            </IconButton>
          </div>
          <div className="row wrap mt-4">
            <DropdownMenu label="Keyboard menu" items={actions} />
            <Popover label="Explain this state">
              <p>Popover content, focusable and dismissible with Escape.</p>
            </Popover>
            <ContextMenu items={actions}>
              <p>Right-click or Shift F10 for context actions.</p>
            </ContextMenu>
          </div>
          <Tabs
            label="Example tabs"
            value={tab}
            onChange={setTab}
            options={[
              { value: "one", label: "Overview" },
              { value: "two", label: "Details" },
            ]}
          />
          <p>Selected tab: {tab}</p>
          <SegmentedControl
            label="Example segments"
            value={choice}
            onChange={setChoice}
            options={[
              { value: "one", label: "First" },
              { value: "two", label: "Second" },
            ]}
          />
        </Card>
        <SurfacePanel>
          <SectionHeader title="Forms" />
          <div className="stack">
            <TextInput
              label="Workspace label"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <NumberInput label="Count" defaultValue="3" min={0} />
            <CurrencyInput label="Amount · INR" defaultValue="1234.50" />
            <SearchInput
              label="Filter example"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <Select
              label="Select example"
              value={choice}
              onChange={setChoice}
              options={[
                { value: "one", label: "First option" },
                { value: "two", label: "Second option" },
                {
                  value: "disabled",
                  label: "Unavailable option",
                  disabled: true,
                },
              ]}
            />
            <Combobox
              label="Suggested category"
              options={["Banking", "Spending", "Investments"]}
              value={text}
              onChange={setText}
            />
            <Checkbox
              label="Include demonstration context"
              checked={checked}
              onChange={setChecked}
            />
            <Switch
              label="Preview enabled"
              checked={checked}
              onChange={setChecked}
            />
            <RadioGroup
              label="Example ownership"
              value={choice}
              onChange={setChoice}
              options={[
                { value: "one", label: "Private" },
                { value: "two", label: "Shared" },
              ]}
            />
            <Textarea label="Note" placeholder="A local interface field" />
            <DateInput label="Date example" defaultValue="2026-11-12" />
            <FormField
              label="Validation example"
              description="Keep errors beside the control."
            >
              <TextInput
                label="Validated amount"
                error="Use a valid decimal amount."
                defaultValue="invalid"
              />
            </FormField>
            <ValidationMessage>Validation message example</ValidationMessage>
          </div>
        </SurfacePanel>
        <SurfacePanel>
          <SectionHeader title="Overlays & states" />
          <div className="row wrap">
            {["dialog", "drawer", "confirmation", "alert"].map((kind) => (
              <Button key={kind} onClick={() => setOverlay(kind)}>
                Open {kind}
              </Button>
            ))}
            <Button onClick={() => notify("Toast with a real dismiss action.")}>
              Show toast
            </Button>
          </div>
          <Separator />
          <Skeleton />
          <LoadingState label="Loading example" />
          <ErrorState
            description="A recoverable example error."
            action={
              <Button onClick={() => notify("Retry example exercised.")}>
                Retry example
              </Button>
            }
          />
          <EmptyState description="An example with no records." />
          <ScrollArea label="Example scroll area">
            <p>Contained scrolling region.</p>
          </ScrollArea>
        </SurfacePanel>
        <SurfacePanel>
          <SectionHeader title="Exact financial presentation" />
          <FinancialMetric
            label="Net worth example"
            value={data.summary.netWorth}
            change={2.4}
          />
          <div className="row mt-4">
            <CurrencyDisplay value={data.summary.netWorth} compact />
            <PercentageDisplay value={-2.4} signed />
          </div>
          <AllocationLegend
            items={[
              { label: "Banking", value: data.summary.banking },
              { label: "Investments", value: data.summary.investments },
            ]}
          />
          <RewardWalletPreview
            points={3000}
            partners={["DemoAir", "DemoStay"]}
          />
          <SourceStatus source={data.source} />
          <DataFreshnessIndicator source={data.source} />
          <SourceEvidenceHint source={data.source} />
          <TransactionCategoryBadge category="Refund" />
          <PaymentStatusIndicator status="due" />
        </SurfacePanel>
        <SurfacePanel>
          <SectionHeader
            title="Typed table"
            description="Generated rows repeat fixtures for rendering checks; they do not describe financial totals."
            action={
              <Button onClick={() => setLargeSample((v) => !v)}>
                {largeSample ? "Show small sample" : "Load 1,000 sample rows"}
              </Button>
            }
          />
          <FilterBar>
            <SearchInput
              label="Search table example"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </FilterBar>
          <FinancialDataTable
            label="Example accounts"
            rows={tableRows.filter((a) =>
              a.name.toLowerCase().includes(text.toLowerCase()),
            )}
            selectable
            onRow={(row) => notify(`${row.name} selected.`)}
            columns={[
              {
                key: "name",
                label: "Account",
                render: (a) => a.name,
                sortValue: (a) => a.name,
              },
              {
                key: "balance",
                label: "Balance",
                render: (a) => <CurrencyDisplay value={a.balance} />,
                sortValue: (a) => BigInt(a.balance.minorUnits),
                numeric: true,
              },
            ]}
          />
        </SurfacePanel>
        {(["line", "area", "bar", "donut"] as const).map((kind) => (
          <Chart
            key={kind}
            title={`${kind} chart example`}
            kind={kind}
            data={data.accounts.map((a) => ({
              label: a.name,
              value: a.balance,
            }))}
          />
        ))}
        <Chart title="Empty chart" kind="line" data={[]} />
        <Chart title="Loading chart" kind="area" data={[]} loading />
      </div>
      <SurfacePanel>
        <SectionHeader
          title="Workspace access boundary"
          description="Presentation seam for a future vault controller. No unlock service exists."
        />
        <WorkspaceAccessBoundary state="locked">
          <p>Protected child example</p>
        </WorkspaceAccessBoundary>
      </SurfacePanel>
      <SplitView>
        <DetailsPanel title="Details composition">
          <p>A consistent information hierarchy.</p>
        </DetailsPanel>
        <SurfacePanel>
          <p>Supporting panel.</p>
        </SurfacePanel>
      </SplitView>
      <Dialog
        open={overlay === "dialog"}
        onOpenChange={(v) => {
          if (!v) setOverlay("");
        }}
        title="Dialog example"
        description="Tab remains inside; Escape closes; trigger focus returns."
      >
        <TextInput label="Inside dialog" />
        <Button onClick={() => setOverlay("")}>Done</Button>
      </Dialog>
      <Drawer
        open={overlay === "drawer"}
        onOpenChange={(v) => {
          if (!v) setOverlay("");
        }}
        title="Drawer example"
      >
        <p>Details fit the current window.</p>
        <Button onClick={() => setOverlay("")}>Done</Button>
      </Drawer>
      <ConfirmationDialog
        open={overlay === "confirmation"}
        onOpenChange={(v) => {
          if (!v) setOverlay("");
        }}
        title="Confirm interface action"
        description="No financial record changes."
        onConfirm={() => notify("Confirmation exercised.")}
      />
      <AlertDialog
        open={overlay === "alert"}
        onOpenChange={(v) => {
          if (!v) setOverlay("");
        }}
        title="Review alert example"
        description="An explicit, accessible decision."
        onConfirm={() => notify("Alert acknowledged.")}
      />
    </PageShell>
  );
}
