"use client";
import { useState } from "react";
import {
  AnimatePresence,
  m as motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { ArrowRight, ArrowUpRight, Building2, Plane, Wifi } from "lucide-react";
import { Concept, Mark } from "../brand";
import { transferPoints } from "@/lib/demo-math";
export function Rewards() {
  const [partner, setPartner] = useState("air"),
    [points, setPoints] = useState(3000);
  const reduced = useReducedMotion();
  const x = useMotionValue(0),
    y = useMotionValue(0);
  const rx = useSpring(x, { stiffness: 120, damping: 20 }),
    ry = useSpring(y, { stiffness: 120, damping: 20 });
  const received = transferPoints(points, partner === "air" ? 2 : 1, 1);
  return (
    <section id="rewards" className="rewards-section section-wrap">
      <div className="rewards-copy">
        <p className="eyebrow">03 / CARDS & REWARDS</p>
        <h2>
          Every point.
          <br />A little more
          <br />
          <em>possibility.</em>
        </h2>
        <p>
          Your cards are more than their balances. Explore a vision for
          issuer-aware benefits, shared wallets and transfer rules you can
          actually trace.
        </p>
        <a href="/features#rewards" className="text-link">
          Meet Cards & Rewards <ArrowUpRight size={16} />
        </a>
        <p className="small-note">
          A fictional card and fictional partners. No current issuer terms or
          award availability are represented.
        </p>
      </div>
      <div className="rewards-stage">
        <div className="card-shadow" />
        <motion.div
          className="premium-card"
          style={{ rotateX: reduced ? 0 : rx, rotateY: reduced ? 0 : ry }}
          onPointerMove={(e) => {
            if (reduced || e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            x.set(-(e.clientY - r.top - r.height / 2) / 25);
            y.set((e.clientX - r.left - r.width / 2) / 30);
          }}
          onPointerLeave={() => {
            x.set(0);
            y.set(0);
          }}
        >
          <div className="card-top">
            <span>
              AUREL<span>RESERVE</span>
            </span>
            <Mark />
          </div>
          <div className="card-art" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="card-chip" aria-hidden="true">
            <i />
            <i />
          </div>
          <Wifi className="card-contactless" size={19} />
          <div className="card-bottom">
            <span>
              JORDAN A.<small>FICTIONAL STUDIO CARD</small>
            </span>
            <span>01 / ∞</span>
          </div>
        </motion.div>
        <div className="transfer-console">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">ILLUSTRATIVE REWARDS WALLET</span>
              <h3>
                {points.toLocaleString("en-IN")} <small>points</small>
              </h3>
            </div>
            <span className="date-pill">FICTIONAL RULE</span>
          </div>
          <div
            className="points-presets"
            aria-label="Choose illustrative sending points"
          >
            {[3000, 6000, 9000].map((p) => (
              <button
                key={p}
                aria-pressed={points === p}
                onClick={() => setPoints(p)}
              >
                {p.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
          <div
            className="transfer-partners"
            aria-label="Fictional transfer partner"
          >
            <button
              aria-pressed={partner === "air"}
              onClick={() => setPartner("air")}
            >
              <Plane size={19} />
              <span>
                Northstar Air<small>Example ratio 1 : 2</small>
              </span>
              <ArrowUpRight size={14} />
            </button>
            <button
              aria-pressed={partner === "hotel"}
              onClick={() => setPartner("hotel")}
            >
              <Building2 size={19} />
              <span>
                Stillwater Hotels<small>Example ratio 1 : 1</small>
              </span>
              <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="transfer-line" aria-hidden="true">
            <span />
            {
              <motion.div
                key={`${partner}${points}`}
                initial={reduced ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6 }}
              />
            }
            <ArrowRight size={15} />
          </div>
          <div className="receiving-points" aria-live="polite">
            <span>ILLUSTRATIVE RECEIVING UNITS</span>
            <AnimatePresence mode="wait" initial={false}>
              <motion.strong
                key={received}
                initial={{ opacity: 0, y: reduced ? 0 : 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                {received.toLocaleString("en-IN")}
                <small>{partner === "air" ? "miles" : "hotel points"}</small>
              </motion.strong>
            </AnimatePresence>
            <p>Transfer quantity ≠ cash value or a bookable redemption.</p>
          </div>
        </div>
        <Concept>Interactive concept · fictional programs and rules</Concept>
      </div>
    </section>
  );
}
