"use client";
import { useState } from "react";
import {
  ArrowRight,
  Database,
  GitBranch,
  LockKeyhole,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { useFinances } from "./financial-context";
import { formatINR } from "@/lib/demo-math";

export function PrivacyBoundary() {
  const [allowed, setAllowed] = useState(false);
  const { budget } = useFinances();
  return (
    <div
      className={`privacy-boundary ${allowed ? "context-allowed" : "context-private"}`}
    >
      <div className="boundary-toolbar">
        <span className="eyebrow">
          <ShieldCheck size={14} /> CONNECTIONS, BY CHOICE
        </span>
        <span className="boundary-status">
          <i />
          {allowed ? "One context allowed" : "Your records stay yours"}
        </span>
      </div>
      <div className="boundary-diagram">
        <div className="boundary-vault">
          <Database size={30} />
          <span className="micro">YOUR LOCAL VAULT</span>
          <h3>A home for your records.</h3>
          <div className="vault-records">
            <span>Accounts</span>
            <span>Holdings</span>
            <span>Saved plans</span>
          </div>
          <p>Ownership, source dates and context stay together.</p>
        </div>
        <div className="boundary-gate">
          <span className="gate-wire" aria-hidden="true">
            <i />
            <ArrowRight size={16} />
          </span>
          <div className="gate-toggle">
            <LockKeyhole size={20} />
            <span>Trip context</span>
            <button
              role="switch"
              aria-checked={allowed}
              aria-label="Allow trip context for Tywin"
              onClick={() => setAllowed((v) => !v)}
            >
              <i />
            </button>
            <small>{allowed ? "Allowed by you" : "Private by default"}</small>
          </div>
          <span className="gate-wire" aria-hidden="true">
            <i />
            <ArrowRight size={16} />
          </span>
        </div>
        <div className="boundary-assistant">
          <Sparkles size={25} />
          <span className="micro">OPTIONAL INTELLIGENCE</span>
          <h3>Tywin, on your terms.</h3>
          <div className="boundary-context" aria-live="polite">
            {allowed ? (
              <>
                <span>Japan · saved trip budget</span>
                <strong>{formatINR(budget)}</strong>
                <small>Only this trip context is allowed.</small>
              </>
            ) : (
              <>
                <LockKeyhole size={22} />
                <strong>No context shared</strong>
                <small>You decide what crosses this boundary.</small>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="boundary-caption">
        <GitBranch size={15} />
        <p>
          Context access and permission to change a record are separate choices.
          Proposed changes still need your approval.
        </p>
      </div>
    </div>
  );
}
