"use client";
import { useRef, useState } from "react";
import {
  m as motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  ChartNoAxesCombined,
  CreditCard,
  Landmark,
  Plane,
  ReceiptText,
  Target,
} from "lucide-react";
import { Mark } from "../brand";

const nodes = [
  { name: "Banks", detail: "Accounts & deposits", icon: Landmark },
  {
    name: "Investments",
    detail: "Positions & history",
    icon: ChartNoAxesCombined,
  },
  { name: "Cards", detail: "Dues & benefits", icon: CreditCard },
  { name: "Rewards", detail: "Wallets & partners", icon: Target },
  { name: "Spending", detail: "Statements & categories", icon: ReceiptText },
  { name: "Trips", detail: "Bookings & budgets", icon: Plane },
];
export function Convergence() {
  const ref = useRef<HTMLElement>(null);
  const [combined, setCombined] = useState(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 65%"],
  });
  const path = useTransform(scrollYProgress, [0, 0.85], [0, 1]);
  return (
    <section id="connected" className="convergence section-wrap" ref={ref}>
      <div className="section-heading split-heading">
        <div>
          <p className="eyebrow">01 / CONNECT THE DOTS</p>
          <h2>
            Many moving parts.
            <br />
            <em>One point of view.</em>
          </h2>
        </div>
        <p>
          Your financial life doesn’t happen in one place.
          <br />
          Understanding it should. MYRITH is being designed
          <br className="desktop-break" /> to bring the pieces together, without
          losing their sources.
        </p>
      </div>
      <div className={`convergence-map ${combined ? "is-combined" : ""}`}>
        <svg
          className="convergence-wires"
          viewBox="0 0 1100 360"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[65, 180, 295].flatMap((y) => [
            <motion.path
              key={`l${y}`}
              d={`M210 ${y}C390 ${y} 330 180 550 180`}
              fill="none"
              stroke="#b49d6b"
              strokeWidth="1"
              style={{ pathLength: reduced || combined ? 1 : path }}
            />,
            <motion.path
              key={`r${y}`}
              d={`M890 ${y}C710 ${y} 770 180 550 180`}
              fill="none"
              stroke="#b49d6b"
              strokeWidth="1"
              style={{ pathLength: reduced || combined ? 1 : path }}
            />,
          ])}
        </svg>
        {nodes.map(({ name, detail, icon: Icon }, i) => (
          <motion.div
            transition={{ duration: 0.6 }}
            key={name}
            className={`source-node source-${i}`}
          >
            <Icon size={20} />
            <div>
              <strong>{name}</strong>
              <small>{detail}</small>
            </div>
            <span className="node-led" />
          </motion.div>
        ))}
        <div className="convergence-center">
          <Mark />
          <span>MYRITH</span>
          <small>THE CONNECTED VIEW</small>
        </div>
      </div>
      <div className="convergence-end">
        <p>
          One workspace. Each source still visible.
          <br />
          <span>
            Concept architecture · connections subject to verification
          </span>
        </p>
        <button
          className="text-link"
          onClick={() => setCombined(!combined)}
          aria-pressed={combined}
        >
          {combined ? "See separate sources" : "Bring it together"}{" "}
          <ArrowRight size={16} />
        </button>
      </div>
    </section>
  );
}
