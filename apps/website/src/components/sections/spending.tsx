"use client";
import { useState } from "react";
import { AnimatePresence, m as motion } from "motion/react";
import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  FileText,
  FolderInput,
  ListFilter,
} from "lucide-react";
import { Concept } from "../brand";
const steps = [
  {
    name: "Download your statements",
    icon: ArrowDownToLine,
    description:
      "A monthly bank or card statement. PDF, CSV or XLSX formats, subject to tested parser support.",
  },
  {
    name: "Import inside Spending",
    icon: FolderInput,
    description:
      "The planned desktop Spending tab brings extraction, duplicate detection and review into one workflow.",
  },
  {
    name: "Understand the month",
    icon: ListFilter,
    description:
      "Review categories and coverage. Keep repayments and transfers separate from purchase expenses.",
  },
];
export function SpendingStory() {
  const [step, setStep] = useState(0);
  return (
    <section id="spending" className="spending-section section-wrap">
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">04 / LESS BOOKKEEPING. MORE UNDERSTANDING.</p>
          <h2>
            Your month.
            <br />
            <em>In the right context.</em>
          </h2>
        </div>
        <p>
          No daily purchase diary. The planned workflow starts
          <br className="desktop-break" /> with the statements you already have.
        </p>
      </div>
      <div className="spending-story">
        <div className="workflow-steps" aria-label="Monthly Spending workflow">
          {steps.map(({ name, icon: Icon, description }, i) => (
            <button
              key={name}
              aria-pressed={step === i}
              onClick={() => setStep(i)}
            >
              <span className="step-number">0{i + 1}</span>
              <span>
                <strong>{name}</strong>
                <small>{description}</small>
              </span>
              <Icon size={20} />
            </button>
          ))}
        </div>
        <div className="spending-stage">
          <div className="stage-top">
            <span>MYRITH / SPENDING</span>
            <Concept>Synthetic statement concept</Concept>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
            >
              {step === 0 ? (
                <div className="statement-illustration">
                  <div className="paper-sheet">
                    <FileText size={25} />
                    <span>MONTHLY STATEMENT</span>
                    <strong>October 2026</strong>
                    <div className="paper-lines">
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <div className="paper-total">
                      SYNTHETIC SAMPLE<span>PDF · CSV · XLSX</span>
                    </div>
                  </div>
                  <span className="file-stamp">
                    YOUR MONTH,
                    <br />
                    READY FOR REVIEW.
                  </span>
                </div>
              ) : step === 1 ? (
                <div className="import-illustration">
                  <FolderInput size={36} />
                  <h3>Import Monthly Statements</h3>
                  <p>Inside the desktop Spending tab.</p>
                  <div className="import-file">
                    <FileText size={20} />
                    <span>
                      october-demo.csv
                      <small>Synthetic example · no upload on this site</small>
                    </span>
                    <Check size={18} />
                  </div>
                  <div className="demo-progress">
                    <motion.i
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.7 }}
                    />
                  </div>
                  <p className="small-note">
                    Preview → check duplicates → review → accept
                  </p>
                </div>
              ) : (
                <div className="statement-results">
                  <div className="result-heading">
                    <span>OBSERVED PURCHASE EXPENSES</span>
                    <strong>₹42,850</strong>
                    <small>
                      Available statement records · coverage still matters
                    </small>
                  </div>
                  {[
                    ["Groceries", "₹12,400", "29%"],
                    ["Dining", "₹9,650", "23%"],
                    ["Other expenses", "₹20,800", "48%"],
                  ].map(([label, value, width]) => (
                    <div className="spend-row" key={label}>
                      <span>{label}</span>
                      <i style={{ width }} />
                      <strong>{value}</strong>
                    </div>
                  ))}
                  <div className="movement-note">
                    <Check size={14} />
                    <span>
                      Card repayment ₹15,000
                      <br />
                      <small>Settlement, not another purchase expense.</small>
                    </span>
                  </div>
                  <div className="movement-note">
                    <Check size={14} />
                    <span>
                      Own-account transfer ₹10,000
                      <br />
                      <small>Money moved. Consumption unchanged.</small>
                    </span>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <button
            className="stage-next text-link"
            onClick={() => setStep((step + 1) % 3)}
          >
            {step === 2 ? "Replay the workflow" : "Next step"}
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}
