import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { useWorkspace } from "../state/Workspace";
import { formatMoney } from "../lib/format";
import {
  Badge,
  Button,
  ConfirmationDialog,
  SurfacePanel,
  Textarea,
  EmptyState,
} from "./ui";
export function TywinConversation({
  context = "your workspace",
}: {
  context?: string;
}) {
  const {
    data,
    notify,
    mode,
    pinnedExplanation,
    setPinnedExplanation,
    setOverlay,
  } = useWorkspace();
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [submittedQuestion, setSubmittedQuestion] = useState("");
  const [approval, setApproval] = useState(false);
  const approved =
    pinnedExplanation?.question === submittedQuestion &&
    pinnedExplanation?.answer === answer;
  const prompts = [
    "Explain my net worth",
    "Why are transfers excluded?",
    "Review the Kyoto budget",
  ];
  const show = (question: string) => {
    setQuery(question);
    setSubmittedQuestion(question);
    setAnswer(
      question.toLowerCase().includes("transfer")
        ? "A transfer moves money you already own. The demo card repayment settles an earlier liability; counting it again would duplicate spending. October purchases less refunds total " +
            formatMoney(data.spending.net) +
            "."
        : question.toLowerCase().includes("kyoto")
          ? `Kyoto has a demo budget of ${formatMoney(data.trips[0]!.budget)}: ${formatMoney(data.trips[0]!.paid)} paid, ${formatMoney(data.trips[0]!.committed)} committed and unpaid, and ${formatMoney(data.trips[0]!.unallocated)} unallocated. Paid bookings and commitments remain distinct.`
          : `The demo snapshot contains ${formatMoney(data.summary.assets)} of assets and ${formatMoney(data.summary.liabilities)} of liabilities. Assets less liabilities gives a net worth of ${formatMoney(data.summary.netWorth)}. This is a scripted explanation of synthetic fixtures.`,
    );
  };
  if (mode === "empty")
    return (
      <EmptyState
        title="No financial context yet"
        description="Open the demonstration workspace to inspect scripted examples. No provider is connected."
      />
    );
  return (
    <div className="tywin-conversation stack">
      <div className="row between">
        <Badge tone="accent">Scripted preview</Badge>
        <Badge>Provider not connected</Badge>
      </div>
      <div className="tywin-identity">
        <span className="tywin-symbol">
          <Sparkles size={24} />
        </span>
        <div>
          <h2>A little more perspective.</h2>
          <p>Explore the context behind {context}.</p>
        </div>
      </div>
      <p className="muted small-copy">
        Choose a sample question to inspect the intended experience. No AI model
        is running and no data leaves this application.
      </p>
      <Link
        className="button button-ghost"
        to="/settings/ai-providers"
        onClick={() => setOverlay(null)}
      >
        Review Tywin provider setup ↗
      </Link>
      <div className="suggestions">
        {prompts.map((prompt) => (
          <Button key={prompt} onClick={() => show(prompt)}>
            {prompt}
            <span aria-hidden="true">↗</span>
          </Button>
        ))}
      </div>
      {answer && (
        <>
          <div className="message-user">{submittedQuestion}</div>
          <SurfacePanel className="message-assistant">
            <div className="row">
              <Sparkles size={16} />
              <strong>Tywin · demonstration</strong>
            </div>
            <p>{answer}</p>
            <div className="tool-trace">
              <Check size={13} />
              <span>Illustrated tool result · read synthetic snapshot</span>
            </div>
            <details>
              <summary>
                <FileText size={13} /> Sources in this example
              </summary>
              <p>
                Demo workspace snapshot · 12 Nov 2026
                <br />
                Central synthetic balances, classifications and trip bookings.
              </p>
            </details>
          </SurfacePanel>
          <SurfacePanel>
            <div className="row between">
              <h3>Proposed action preview</h3>
              <Badge>Approval required</Badge>
            </div>
            <p className="small-copy muted">
              Pin this explanation inside this temporary interface session.
            </p>
            <Button onClick={() => setApproval(true)} disabled={approved}>
              {approved ? "Pinned in this session" : "Review proposed action"}
            </Button>
          </SurfacePanel>
        </>
      )}
      {pinnedExplanation && (
        <SurfacePanel aria-label="Pinned explanation">
          <div className="row between">
            <h3>Pinned explanation</h3>
            <Button variant="ghost" onClick={() => setPinnedExplanation(null)}>
              Unpin
            </Button>
          </div>
          <p className="small-copy mt-3">
            <strong>{pinnedExplanation.question}</strong>
          </p>
          <p className="small-copy muted mt-3">{pinnedExplanation.answer}</p>
        </SurfacePanel>
      )}
      <Textarea
        label="Your question"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Sample questions only in this preview"
      />
      <Button disabled={!query.trim()} onClick={() => show(query)}>
        Show scripted response
      </Button>
      <p className="preview-note row">
        <ShieldCheck size={15} /> Read-only synthetic context · no tools can
        change financial records.
      </p>
      <ConfirmationDialog
        open={approval}
        onOpenChange={setApproval}
        title="Approve this interface action?"
        description="This pins the demo explanation in memory for this session only. No financial record will change."
        confirmLabel="Pin demo explanation"
        onConfirm={() => {
          setPinnedExplanation({ question: submittedQuestion, answer });
          notify("Demo explanation pinned in this session.");
        }}
      />
    </div>
  );
}
