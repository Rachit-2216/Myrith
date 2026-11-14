import { useState } from "react";
import { useWorkspace, useSelection } from "../state/Workspace";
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
  Tabs,
} from "../components/ui";
import {
  ChangeIndicator,
  DataFreshnessIndicator,
} from "../components/financial";
import type { Article } from "../types/workspace";
export default function Market() {
  const {
    data,
    notify,
    savedResearch: saved,
    setSavedResearch: setSaved,
  } = useWorkspace();
  const [tab, setTab] = useSelection("market-tab", "research");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [article, setArticle] = useState<Article | null>(null);
  const articles = data.articles.filter(
    (a) =>
      (tab !== "saved" || saved.includes(a.id)) &&
      `${a.title} ${a.summary}`.toLowerCase().includes(search.toLowerCase()) &&
      (category === "all" || a.id === category),
  );
  return (
    <PageShell
      title="Market Intelligence"
      eyebrow="Research desk"
      description="A quieter way to organise the information around your investments."
    >
      <div className="grid-3 mb-6">
        {data.market.map((item) => (
          <SurfacePanel key={item.id}>
            <p className="eyebrow">Fictional index</p>
            <h3>{item.name}</h3>
            <div className="row between mt-4">
              <strong className="text-2xl numeric">{item.value}</strong>
              <ChangeIndicator value={item.changePercent} />
            </div>
            <p className="muted text-xs mt-3">{item.note}</p>
          </SurfacePanel>
        ))}
      </div>
      <Tabs
        label="Research view"
        value={tab}
        onChange={setTab}
        options={[
          { value: "research", label: "Research notes" },
          { value: "watchlist", label: "Watchlist" },
          { value: "saved", label: `Saved (${saved.length})` },
          { value: "announcements", label: "Issuer announcements" },
        ]}
      />
      {tab === "watchlist" ? (
        <SurfacePanel>
          <SectionHeader
            title="Demonstration watchlist"
            description="Linked fictional instruments, not live quotes."
          />
          {data.holdings.slice(0, 4).map((h) => (
            <div className="list-row" key={h.id}>
              <span>
                <strong>{h.name}</strong>
                <small>{h.group} · linked demo holding</small>
              </span>
              <ChangeIndicator value={h.changePercent} label="historical" />
            </div>
          ))}
        </SurfacePanel>
      ) : tab === "announcements" ? (
        <SurfacePanel>
          <SectionHeader title="Issuer announcements" />
          <PreviewNote>
            No announcement feed is connected. Real issuer events will appear
            with source links and publication timestamps when a licensed source
            is implemented.
          </PreviewNote>
          <Badge>Source not connected</Badge>
        </SurfacePanel>
      ) : (
        <>
          <FilterBar>
            <SearchInput
              label="Search research notes"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Select
              label="Research category"
              value={category}
              onChange={setCategory}
              options={[
                { value: "all", label: "All topics" },
                ...data.articles.map((a) => ({ value: a.id, label: a.title })),
              ]}
            />
          </FilterBar>
          <div className="grid-3">
            {articles.map((a) => (
              <SurfacePanel key={a.id}>
                <p className="eyebrow">{a.category}</p>
                <h2>{a.title}</h2>
                <p className="muted small-copy my-4">{a.summary}</p>
                <div className="row between">
                  <small>{a.date}</small>
                  <Button onClick={() => setArticle(a)}>Read note ↗</Button>
                </div>
              </SurfacePanel>
            ))}
          </div>
          {!articles.length && (
            <PreviewNote>
              No matching notes. Save a demonstration note or change the filter.
            </PreviewNote>
          )}
        </>
      )}
      <div className="mt-6">
        <DataFreshnessIndicator source={data.source} />
      </div>
      <Drawer
        open={!!article}
        onOpenChange={(open) => {
          if (!open) setArticle(null);
        }}
        title={article?.title || "Research note"}
        description="Demonstration learning note · not a real market event"
      >
        {article && (
          <div className="stack">
            <Badge>{article.category}</Badge>
            <p>{article.summary}</p>
            <p className="muted small-copy">
              Published in the fictional snapshot on {article.date}. No
              investment recommendation or licensed news content is provided.
            </p>
            <Button
              onClick={() => {
                setSaved((s) =>
                  s.includes(article.id)
                    ? s.filter((id) => id !== article.id)
                    : [...s, article.id],
                );
                notify(
                  saved.includes(article.id)
                    ? "Demo note removed from saved."
                    : "Demo note saved for this session.",
                );
              }}
            >
              {saved.includes(article.id)
                ? "Remove saved note"
                : "Save demo note"}
            </Button>
          </div>
        )}
      </Drawer>
    </PageShell>
  );
}
