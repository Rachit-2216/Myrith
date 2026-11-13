"use client";
import { useRef, useState } from "react";
import {
  m as motion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  CreditCard,
  FileText,
  House,
  Landmark,
  Plane,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Mark } from "./brand";
import { useFinances } from "./financial-context";
import { formatINR } from "@/lib/demo-math";

const nodes = [
  {
    name: "Banking",
    icon: Landmark,
    detail: "Accounts & deposits",
    point: [135, 115],
    control: [300, 115],
    note: "₹8,40,000 across savings and deposits. Source confirmed 12 November 2026.",
  },
  {
    name: "Spending",
    icon: Wallet,
    detail: "The month, understood",
    point: [135, 300],
    control: [320, 300],
    note: "₹42,850 of October purchases. Repayments, own-account transfers and duplicate observations stay distinct.",
  },
  {
    name: "Investments",
    icon: TrendingUp,
    detail: "Holdings & history",
    point: [135, 485],
    control: [300, 485],
    note: "₹16,40,000 of recorded holdings at 31 October. Historical records are separate from Wealth Lab scenarios.",
  },
  {
    name: "Cards & Rewards",
    icon: CreditCard,
    detail: "Points with a purpose",
    point: [865, 115],
    control: [700, 115],
    note: "HDFC Reward Points, Axis EDGE Miles and Amex Membership Rewards. Each programme keeps its own rules.",
  },
  {
    name: "Trips & Goals",
    icon: Plane,
    detail: "Bookings & commitments",
    point: [865, 300],
    control: [680, 300],
    note: "Paid bookings and unpaid commitments connect to the plan without counting a payment twice.",
  },
  {
    name: "Tywin",
    icon: Sparkles,
    detail: "Optional intelligence",
    point: [865, 485],
    control: [700, 485],
    note: "An answer grounded in permitted records. Evidence is visible; proposed changes need your approval.",
  },
  {
    name: "Reports",
    icon: FileText,
    detail: "A record you can retrace",
    point: [500, 55],
    control: [500, 160],
    note: "Reports carry the dates, ownership and source coverage of the records behind them.",
  },
  {
    name: "Household",
    icon: House,
    detail: "Shared by choice",
    point: [500, 545],
    control: [500, 440],
    note: "Personal and joint ownership stay explicit. Visibility is a deliberate choice.",
  },
] as const;
function ConnectionWire({
  node,
  index,
  progress,
  active,
}: {
  node: (typeof nodes)[number];
  index: number;
  progress: MotionValue<number>;
  active: boolean;
}) {
  const t = useTransform(
    progress,
    [0.02 + index * 0.025, 0.72 + index * 0.02],
    [0, 1],
  );
  const cx = useTransform(t, (p) =>
    Number(
      (
        (1 - p) ** 2 * node.point[0] +
        2 * (1 - p) * p * node.control[0] +
        p * p * 500
      ).toFixed(2),
    ),
  );
  const cy = useTransform(t, (p) =>
    Number(
      (
        (1 - p) ** 2 * node.point[1] +
        2 * (1 - p) * p * node.control[1] +
        p * p * 300
      ).toFixed(2),
    ),
  );
  const d = `M${node.point.join(",")} Q${node.control.join(",")} 500,300`;
  return (
    <g className={active ? "wire-selected" : ""}>
      <path className="wire-track" d={d} />
      <motion.path className="wire-energy" d={d} style={{ pathLength: t }} />
      <motion.circle className="wire-packet" cx={cx} cy={cy} r="3.5" />
    </g>
  );
}
export function ScrollConvergence() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const { budget } = useFinances();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 70%"],
  });
  const scale = useTransform(scrollYProgress, [0, 0.7, 1], [0.88, 1.08, 1]);
  const rotation = useTransform(scrollYProgress, [0, 1], [-20, 20]);
  const railX = useTransform(scrollYProgress, [0, 1], [100, -180]);
  return (
    <section
      id="connected"
      className="convergence-scroll section-wrap"
      ref={ref}
    >
      <div className="convergence-sticky">
        <div className="constellation-heading">
          <div>
            <p className="eyebrow">EVERY PART HAS A PLACE</p>
            <h2>
              Many moving parts.
              <br />
              <span>One point of view.</span>
            </h2>
          </div>
          <p>
            Scroll to bring your financial world together.
            <br />
            Choose a source to follow its context.
          </p>
        </div>
        <div
          className="source-constellation"
          aria-label="Sources connected through MYRITH"
        >
          <svg
            className="constellation-wires"
            viewBox="0 0 1000 600"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {nodes.map((node, i) => (
              <ConnectionWire
                key={node.name}
                node={node}
                index={i}
                progress={scrollYProgress}
                active={active === i}
              />
            ))}
          </svg>
          {nodes.map((node, i) => (
            <motion.button
              key={node.name}
              className={`constellation-node constellation-node-${i}`}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              whileHover={{ scale: 1.035 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="constellation-node-icon">
                <node.icon size={19} />
              </span>
              <span>
                <strong>{node.name}</strong>
                <small>{node.detail}</small>
              </span>
              <span className="source-signal" />
            </motion.button>
          ))}
          <motion.div className="myrith-core" style={{ scale }}>
            <motion.div
              className="core-outline"
              style={{ rotate: rotation }}
              aria-hidden="true"
            />
            <div className="core-glass">
              <Mark />
              <strong>MYRITH</strong>
              <span>YOUR CONNECTED WORLD</span>
            </div>
          </motion.div>
        </div>
        <div className="constellation-context" aria-live="polite">
          <ShieldCheck size={15} />
          <strong>{nodes[active].name}</strong>
          <p>
            {active === 4
              ? `${formatINR(budget)} saved Japan budget. ₹85,000 paid and ₹40,000 committed, with each booking linked to its evidence.`
              : nodes[active].note}
          </p>
        </div>
      </div>
      <div className="kinetic-rail-window" aria-hidden="true">
        <motion.div className="kinetic-rail" style={{ x: railX }}>
          <span>EVERY NUMBER.</span>
          <span>EVERY CONNECTION.</span>
          <span>YOUR PERSPECTIVE.</span>
        </motion.div>
      </div>
    </section>
  );
}
