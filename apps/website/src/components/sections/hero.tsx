"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  AnimatePresence,
  m as motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Landmark,
  Layers3,
  CreditCard,
  Plane,
  ChartNoAxesCombined,
  Sparkles,
} from "lucide-react";
import { Mark } from "../brand";

const lenses = ["banking", "investments", "spending", "rewards"];
const systems = [
  { name: "BANKING", sub: "The everyday", icon: Landmark },
  { name: "INVESTMENTS", sub: "The long view", icon: ChartNoAxesCombined },
  { name: "REWARDS", sub: "The possibilities", icon: CreditCard },
  { name: "SPENDING", sub: "The details", icon: Layers3 },
  { name: "TRIPS & GOALS", sub: "The next chapter", icon: Plane },
  { name: "INTELLIGENCE", sub: "The perspective", icon: Sparkles },
];

export function Hero() {
  const [lens, setLens] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const mx = useMotionValue(0),
    my = useMotionValue(0);
  const rx = useSpring(my, { stiffness: 80, damping: 22 }),
    ry = useSpring(mx, { stiffness: 80, damping: 22 });
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 90]);
  return (
    <section
      className="hero section-wrap"
      ref={ref}
      aria-labelledby="hero-title"
    >
      <div className="hero-topline">
        <span>
          <span className="status-dot" /> A FINANCIAL OPERATING SYSTEM, IN THE
          MAKING
        </span>
        <span>01 / A NEW PERSPECTIVE</span>
      </div>
      <div className="hero-grid">
        <div className="hero-copy">
          <motion.div initial={false} animate={{ opacity: 1 }}>
            <p className="eyebrow">YOUR WORLD. BROUGHT INTO FOCUS.</p>
            <h1 id="hero-title">
              Your money.
              <br />A clearer
              <br />
              <em>perspective.</em>
            </h1>
          </motion.div>
          <p className="hero-description">
            Accounts. Investments. The next big plan.
            <br className="desktop-break" /> Designed to come together in one
            private,
            <br className="desktop-break" /> local-first desktop workspace.
          </p>
          <div className="hero-actions">
            <Link className="button" href="#product">
              Explore MYRITH <ArrowDown size={17} />
            </Link>
            <Link className="text-link" href="/download">
              In development <ArrowUpRight size={16} />
            </Link>
          </div>
          <div className="lens-picker">
            <span>A new lens on</span>
            <button
              onClick={() => setLens((lens + 1) % lenses.length)}
              className="morph-button"
              aria-label={`A new lens on ${lenses[lens]}. Show next capability.`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={lens}
                  initial={{ y: reduced ? 0 : 22, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: reduced ? 0 : -22, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {lenses[lens]}.
                </motion.span>
              </AnimatePresence>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
        <motion.div
          className="instrument-scene"
          style={{ y: reduced ? 0 : y }}
          onPointerMove={(e) => {
            if (reduced || e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            mx.set((e.clientX - r.left - r.width / 2) / 60);
            my.set(-(e.clientY - r.top - r.height / 2) / 65);
          }}
          onPointerLeave={() => {
            mx.set(0);
            my.set(0);
          }}
        >
          <motion.div
            className="instrument"
            style={{ rotateX: reduced ? 0 : rx, rotateY: reduced ? 0 : ry }}
          >
            <div className="instrument-grid" aria-hidden="true" />
            <svg
              className="orbital-lines"
              viewBox="0 0 600 610"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="brass" x1="120" y1="80" x2="480" y2="520">
                  <stop stopColor="#f1dfaf" />
                  <stop offset=".4" stopColor="#8b764b" />
                  <stop offset=".7" stopColor="#d5bc86" />
                  <stop offset="1" stopColor="#4d493b" />
                </linearGradient>
                <linearGradient id="soft-line">
                  <stop stopColor="#d8ba7e" stopOpacity="0" />
                  <stop offset=".5" stopColor="#d8ba7e" stopOpacity=".6" />
                  <stop offset="1" stopColor="#d8ba7e" stopOpacity="0" />
                </linearGradient>
              </defs>
              <ellipse
                cx="300"
                cy="305"
                rx="241"
                ry="145"
                transform="rotate(-39 300 305)"
                stroke="url(#brass)"
                strokeWidth="1.3"
              />
              <ellipse
                cx="300"
                cy="305"
                rx="215"
                ry="214"
                stroke="#34443b"
                strokeDasharray="1 10"
              />
              <ellipse
                cx="300"
                cy="305"
                rx="234"
                ry="83"
                transform="rotate(28 300 305)"
                stroke="url(#soft-line)"
              />
              <ellipse
                cx="300"
                cy="305"
                rx="126"
                ry="238"
                transform="rotate(37 300 305)"
                stroke="url(#brass)"
                strokeWidth=".7"
              />
              {[
                [136, 125],
                [480, 190],
                [491, 400],
                [166, 492],
                [85, 330],
                [375, 76],
              ].map(([x, y], i) => (
                <g key={i}>
                  <path
                    d={`M${x} ${y}L300 305`}
                    stroke="#6c785d"
                    strokeOpacity=".3"
                    strokeDasharray="3 5"
                  />
                  <circle cx={x} cy={y} r="4" fill="#d8ba7e" />
                  <circle
                    cx={x}
                    cy={y}
                    r="9"
                    stroke="#d8ba7e"
                    strokeOpacity=".3"
                  />
                </g>
              ))}
              <path
                d="M146 140C252 83 442 103 496 242"
                stroke="url(#brass)"
                strokeWidth="3"
              />
              <path
                d="M103 356C143 457 263 530 397 478"
                stroke="url(#brass)"
                strokeWidth="2"
              />
            </svg>
            <div className="instrument-core">
              <div className="core-engraving">
                A LITTLE WISDOM. A WIDER VIEW.
              </div>
              <div className="core-logo">
                <Mark />
              </div>
              <span>MYRITH</span>
              <div className="core-lines">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
              <small>FINANCIAL ATLAS / 01</small>
            </div>
            <div className="instrument-plate plate-one">
              <Landmark size={17} />
              <div>
                <small>ACCOUNTS</small>
                <span>Every balance. In view.</span>
              </div>
              <i className="tiny-dot" />
            </div>
            <div className="instrument-plate plate-two">
              <div className="mini-sparkline">
                <svg viewBox="0 0 70 24">
                  <path
                    d="M1 23L10 17 19 19 29 10 40 14 49 8 58 11 69 1"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
              </div>
              <small>THE LONG VIEW</small>
              <span>Follow the whole portfolio.</span>
            </div>
            <div className="instrument-coordinate coordinate-a">
              THE RECORD
              <br />
              THE CONTEXT
            </div>
            <div className="instrument-coordinate coordinate-b">
              ONE WORLD.
              <br />
              MANY MOVING PARTS.
            </div>
            <div className="instrument-caption">
              <span>THE FINANCIAL ATLAS</span>
              <span>ORIGINAL PRODUCT ILLUSTRATION</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
      <div className="hero-bottom">
        <p>Wisdom in every number.</p>
        <span>BUILT FOR YOUR COMPUTER. DESIGNED AROUND YOU.</span>
        <a
          href="#connected"
          aria-label="Scroll to the connected finances story"
        >
          <ArrowDown size={18} />
        </a>
      </div>
      <div className="system-strip" aria-label="Planned financial capabilities">
        {systems.map(({ name, sub, icon: Icon }) => (
          <div key={name}>
            <Icon size={17} />
            <div>
              <span>{name}</span>
              <small>{sub}</small>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
