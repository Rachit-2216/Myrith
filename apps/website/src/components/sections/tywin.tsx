"use client";
import { useState } from "react";
import { AnimatePresence, m as motion } from "motion/react";
import {
  ArrowRight,
  Check,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Concept } from "../brand";
export function Tywin() {
  const [stage, setStage] = useState<
    "idle" | "answer" | "proposal" | "approved" | "rejected"
  >("idle");
  return (
    <section id="tywin" className="tywin-section section-wrap">
      <div className="tywin-copy">
        <p className="eyebrow">07 / MEET TYWIN</p>
        <h2>
          Intelligence.
          <br />
          <em>
            With your
            <br />
            permission.
          </em>
        </h2>
        <p>
          Designed to work with your numbers, not around them. Tywin will use
          approved tools, show its sources and bring proposed changes back to
          you.
        </p>
        <div className="tywin-principles">
          <span>
            <Check size={14} />
            Optional by design
          </span>
          <span>
            <Check size={14} />
            Your choice of supported model
          </span>
          <span>
            <Check size={14} />
            Explicit approval for changes
          </span>
        </div>
        <a className="text-link" href="/docs#tywin">
          How Tywin is designed <ArrowRight size={15} />
        </a>
      </div>
      <div className="tywin-console">
        <div className="tywin-toolbar">
          <span>
            <Sparkles size={17} />
            TYWIN
          </span>
          <Concept>Scripted concept · no live AI</Concept>
        </div>
        <div className="demo-question">
          <span>YOU / A SCRIPTED EXAMPLE</span>
          <p>
            How much of my Japan trip
            <br />
            is already recorded as paid?
          </p>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stage}
            className="tywin-answer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {stage === "idle" ? (
              <div className="tywin-ready">
                <div className="intelligence-symbol" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
                <p>
                  A question. The right tools.
                  <br />A traceable answer.
                </p>
                <button
                  className="button button-small"
                  onClick={() => setStage("answer")}
                >
                  Run the concept <ArrowRight size={15} />
                </button>
              </div>
            ) : (
              <>
                <ol className="tool-steps">
                  <li>
                    <Check size={13} />
                    <span>Read permitted trip records</span>
                    <small>trips.saved.read</small>
                  </li>
                  <li>
                    <Check size={13} />
                    <span>Calculate unique recorded payments</span>
                    <small>domain engine</small>
                  </li>
                  <li>
                    <Check size={13} />
                    <span>Return source-backed result</span>
                    <small>synthetic data</small>
                  </li>
                </ol>
                <div className="tywin-result">
                  <strong>
                    ₹85,000 <span>recorded as paid.</span>
                  </strong>
                  <p>
                    ₹2,15,000 remains after payments. There is also a separate
                    ₹40,000 unpaid hotel commitment.
                  </p>
                  <div className="source-citation">
                    <FileBadge />
                    Source: synthetic flight booking · payment #DEMO-01
                  </div>
                </div>
                {stage === "answer" ? (
                  <button
                    className="text-link"
                    onClick={() => setStage("proposal")}
                  >
                    Inspect a proposed statement link <ChevronRight size={15} />
                  </button>
                ) : (
                  <div className="proposal">
                    <span>
                      <ShieldCheck size={15} />
                      PROPOSED LOCAL CHANGE
                    </span>
                    <p>
                      Link the synthetic statement row to the existing flight
                      payment. Paid total stays <strong>₹85,000</strong>.
                    </p>
                    {stage === "proposal" ? (
                      <div className="proposal-actions">
                        <button
                          className="button button-small"
                          onClick={() => setStage("approved")}
                        >
                          Approve demo link
                        </button>
                        <button
                          className="text-link"
                          onClick={() => setStage("rejected")}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <p className="approval-result" role="status">
                        {stage === "approved"
                          ? "Demo link approved."
                          : "Proposal rejected. No change."}{" "}
                        Recorded paid remains ₹85,000. No real record was
                        modified.
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
        {stage !== "idle" && (
          <button
            className="replay-button text-link"
            onClick={() => setStage("idle")}
          >
            <RotateCcw size={13} />
            Reset scripted demo
          </button>
        )}
        <div className="tywin-footnote">
          No prompts, financial files or model credentials are collected.
        </div>
      </div>
    </section>
  );
}
function FileBadge() {
  return (
    <span className="citation-square" aria-hidden="true">
      01
    </span>
  );
}
