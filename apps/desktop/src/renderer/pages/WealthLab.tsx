import { useMemo, useState } from "react";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  CurrencyInput,
  NumberInput,
  SectionHeader,
  SurfacePanel,
  Tabs,
  ValidationMessage,
} from "../components/ui";
import {
  CurrencyDisplay,
  FinancialMetric,
  AllocationLegend,
} from "../components/financial";
import { Chart } from "../components/charts";
import {
  calculateDemoProjection,
  parseDemoAnnualRate,
} from "../lib/demoProjection";
import { parseCurrencyInput } from "../lib/format";
import { useWorkspace, useSelection } from "../state/Workspace";
export default function WealthLab() {
  const { preferences } = useWorkspace();
  const [calculator, setCalculator] = useSelection("wealth-calculator", "sip");
  const [initial, setInitial] = useState("100000");
  const [monthly, setMonthly] = useState("10000");
  const [rate, setRate] = useState("8");
  const [months, setMonths] = useState("120");
  const [compared, setCompared] = useState(false);
  const [equity, setEquity] = useState(60);
  const rateBps = parseDemoAnnualRate(rate);
  const output = useMemo(() => {
    try {
      const amount = parseCurrencyInput(initial, "INR");
      const contribution = parseCurrencyInput(
        calculator === "compound" ? "0" : monthly,
        "INR",
      );
      if (!amount || !contribution || rateBps === null) throw new Error();
      return calculateDemoProjection({
        initial: amount,
        monthlyContribution: contribution,
        annualRateBps: rateBps,
        months: Number(months),
      });
    } catch {
      return null;
    }
  }, [initial, monthly, rateBps, months, calculator]);
  const comparison = useMemo(() => {
    if (!output || rateBps === null) return null;
    try {
      return calculateDemoProjection({
        initial: parseCurrencyInput(initial, "INR")!,
        monthlyContribution: parseCurrencyInput(
          calculator === "compound" ? "0" : monthly,
          "INR",
        )!,
        annualRateBps: Math.max(0, rateBps - 200),
        months: Number(months),
      });
    } catch {
      return null;
    }
  }, [output, initial, monthly, rateBps, months, calculator]);
  const chartData =
    output?.points
      .filter(
        (p, index, array) =>
          index === 0 ||
          index === array.length - 1 ||
          index % Math.max(1, Math.ceil(array.length / 8)) === 0,
      )
      .map((p) => ({ label: `Month ${p.month}`, value: p.balance })) || [];
  return (
    <PageShell
      title="Wealth Lab"
      eyebrow="Possibilities, with assumptions"
      description="A dedicated space for hypothetical scenarios. Keep the assumptions in view."
      action={<Badge tone="warning">Hypothetical illustration</Badge>}
    >
      <Tabs
        label="Calculator"
        value={calculator}
        onChange={setCalculator}
        options={[
          { value: "compound", label: "Compound growth" },
          { value: "sip", label: "Monthly investing" },
          { value: "allocation", label: "Allocation studio" },
          { value: "risk", label: "Risk perspective" },
        ]}
      />
      {calculator === "allocation" ? (
        <div className="grid-2">
          <SurfacePanel>
            <SectionHeader
              title="Try a different mix"
              description="Allocation interface preview. No trades or recommendations."
            />
            <label className="field">
              <span>Equities · {equity}%</span>
              <input
                aria-label="Illustrative equity allocation"
                type="range"
                min={0}
                max={100}
                value={equity}
                onChange={(e) => setEquity(Number(e.target.value))}
              />
            </label>
            <AllocationLegend
              items={[
                { label: "Equities", percent: equity },
                { label: "Debt and reserves", percent: 100 - equity },
              ]}
            />
            <PreviewNote>
              These illustrative weights total 100%. A production allocation
              engine, suitability checks and rebalancing are not available.
            </PreviewNote>
          </SurfacePanel>
          <SurfacePanel>
            <SectionHeader title="Scenario comparison" />
            <div className="list-row">
              <span>Current illustration</span>
              <strong>
                {equity} / {100 - equity}
              </strong>
            </div>
            <div className="list-row">
              <span>Balanced reference</span>
              <strong>50 / 50</strong>
            </div>
            <p className="small-copy muted">
              A visual comparison of chosen weights, with no implied return or
              risk guarantee.
            </p>
          </SurfacePanel>
        </div>
      ) : calculator === "risk" ? (
        <div className="grid-2">
          <SurfacePanel>
            <SectionHeader title="Understand the missing dimensions" />
            <div className="stack">
              {[
                "Volatility and drawdown",
                "Concentration across instruments",
                "Liquidity and time horizon",
                "Assumption sensitivity",
              ].map((item) => (
                <div className="list-row" key={item}>
                  <span>{item}</span>
                  <Badge>Engine unavailable</Badge>
                </div>
              ))}
            </div>
          </SurfacePanel>
          <SurfacePanel>
            <SectionHeader title="Risk is more than a return input" />
            <p className="muted small-copy">
              The deterministic example assumes the same rate each month. Real
              outcomes vary. It excludes tax, fees, inflation and losses. No
              suitability or risk score is calculated.
            </p>
          </SurfacePanel>
        </div>
      ) : (
        <div className="dashboard-grid">
          <div className="stack">
            {output ? (
              <>
                <div className="grid-2">
                  <FinancialMetric
                    label="Illustrative ending balance"
                    value={output.endingBalance}
                    locale={preferences.locale}
                    note="Hypothetical · not predicted wealth"
                  />
                  <FinancialMetric
                    label="Total contributions"
                    value={output.totalContributed}
                    locale={preferences.locale}
                    note="Initial amount plus end-month additions"
                  />
                </div>
                <Chart
                  title="One path through the assumptions"
                  description="Fixed nominal rate, interest rounded monthly, contributions at month end. Not a market forecast."
                  kind="area"
                  data={chartData}
                  locale={preferences.locale}
                />
                <SurfacePanel>
                  <div className="row between">
                    <SectionHeader title="Compare a lower-rate scenario" />
                    <Button onClick={() => setCompared((v) => !v)}>
                      {compared ? "Hide comparison" : "Compare assumptions"}
                    </Button>
                  </div>
                  {compared && comparison && (
                    <div className="definition-grid">
                      <div>
                        <p className="muted small-copy">
                          Selected rate · {rate}%
                        </p>
                        <CurrencyDisplay
                          value={output.endingBalance}
                          locale={preferences.locale}
                        />
                      </div>
                      <div>
                        <p className="muted small-copy">
                          Lower rate ·{" "}
                          {(Math.max(0, (rateBps ?? 0) - 200) / 100).toFixed(2)}
                          %
                        </p>
                        <CurrencyDisplay
                          value={comparison.endingBalance}
                          locale={preferences.locale}
                        />
                      </div>
                    </div>
                  )}
                </SurfacePanel>
              </>
            ) : (
              <SurfacePanel>
                <ValidationMessage>
                  Use non-negative INR amounts, a rate from 0% to 20% in 0.01%
                  increments, and 1–360 whole months.
                </ValidationMessage>
              </SurfacePanel>
            )}
          </div>
          <SurfacePanel>
            <SectionHeader
              title="Your assumptions"
              description="Change the inputs to explore the interface."
            />
            <div className="stack">
              <CurrencyInput
                label="Initial amount · INR"
                value={initial}
                onChange={(e) => setInitial(e.target.value)}
              />
              {calculator === "sip" && (
                <CurrencyInput
                  label="Monthly contribution · INR"
                  value={monthly}
                  onChange={(e) => setMonthly(e.target.value)}
                />
              )}
              <NumberInput
                label="Nominal annual rate · %"
                value={rate}
                min={0}
                max={20}
                step={0.01}
                onChange={(e) => setRate(e.target.value)}
              />
              <NumberInput
                label="Duration · months"
                value={months}
                min={1}
                max={360}
                step={1}
                onChange={(e) => setMonths(e.target.value)}
              />
              <PreviewNote>
                {output?.label ||
                  "Illustration is unavailable until inputs are valid."}
              </PreviewNote>
            </div>
          </SurfacePanel>
        </div>
      )}
    </PageShell>
  );
}
