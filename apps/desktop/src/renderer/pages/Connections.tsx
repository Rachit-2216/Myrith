import { useState } from "react";
import { useWorkspace } from "../state/Workspace";
import { PageShell, PreviewNote } from "../components/Page";
import {
  Badge,
  Button,
  Drawer,
  FilterBar,
  SearchInput,
  Select,
  SectionHeader,
  SurfacePanel,
} from "../components/ui";
const catalog = [
  {
    id: "zerodha",
    name: "Zerodha",
    category: "Investments",
    capabilities: ["Holdings", "Transactions"],
    scope: "Read portfolio records",
  },
  {
    id: "groww",
    name: "Groww",
    category: "Investments",
    capabilities: ["Holdings", "Statements"],
    scope: "Review portfolio and statement records",
  },
  {
    id: "indmoney",
    name: "INDmoney",
    category: "Investments",
    capabilities: ["Portfolio overview"],
    scope: "Read supported investment records",
  },
  {
    id: "bank",
    name: "Bank statement sources",
    category: "Banking",
    capabilities: ["Monthly records"],
    scope: "Local review of statements",
  },
  {
    id: "card",
    name: "Card issuers",
    category: "Cards",
    capabilities: ["Bills", "Rewards"],
    scope: "Read supported billing and reward records",
  },
] as const;
export default function Connections() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [selected, setSelected] = useState<(typeof catalog)[number] | null>(
    null,
  );
  const { notify } = useWorkspace();
  return (
    <PageShell
      title="Connections"
      eyebrow="Your sources, clearly understood"
      description="An intended integration catalog. Nothing connects without your permission."
      action={<Badge>0 connected</Badge>}
    >
      <PreviewNote>
        These are planned integrations, not verified or implemented connectors.
        Listed capabilities describe product intent and are subject to provider
        access and approval.
      </PreviewNote>
      <FilterBar>
        <SearchInput
          label="Search planned providers"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          label="Provider category"
          value={category}
          onChange={setCategory}
          options={[
            { value: "all", label: "All categories" },
            ...["Investments", "Banking", "Cards"].map((v) => ({
              value: v,
              label: v,
            })),
          ]}
        />
      </FilterBar>
      <div className="grid-3">
        {catalog
          .filter(
            (p) =>
              (category === "all" || p.category === category) &&
              p.name.toLowerCase().includes(search.toLowerCase()),
          )
          .map((provider) => (
            <SurfacePanel key={provider.id}>
              <div className="provider-monogram">
                {provider.name.slice(0, 1)}
              </div>
              <SectionHeader
                title={provider.name}
                description={provider.category}
              />
              <Badge>Planned integration</Badge>
              <div className="row wrap my-4">
                {provider.capabilities.map((c) => (
                  <Badge key={c}>{c}</Badge>
                ))}
              </div>
              <Button onClick={() => setSelected(provider)}>
                Review intended access ↗
              </Button>
            </SurfacePanel>
          ))}
      </div>
      <Drawer
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
        title={selected?.name || "Provider details"}
        description="Planned integration · no authorization started"
      >
        {selected && (
          <div className="stack">
            <Badge>Not connected</Badge>
            <SectionHeader
              title="Intended permission scope"
              description={selected.scope}
            />
            <p className="small-copy muted">
              No credentials have been requested. Source freshness is
              unavailable because no account has ever been linked.
            </p>
            <Button disabled>Connect provider · unavailable</Button>
            <SectionHeader
              title="Reauthorization pattern"
              description="A future expired connection will display its scope and last successful read before requesting your approval."
            />
            <Button
              onClick={() =>
                notify(
                  "Reauthorization preview only. No provider or browser was contacted.",
                )
              }
            >
              Inspect reauthorization preview
            </Button>
            <PreviewNote>
              Provider access, permission enforcement and secure credential
              storage are not part of this interface build.
            </PreviewNote>
          </div>
        )}
      </Drawer>
    </PageShell>
  );
}
