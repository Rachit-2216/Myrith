"use client";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import {
  AnimatePresence,
  m as motion,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useScroll,
  useTransform,
} from "motion/react";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleCheck,
  CreditCard,
  FileText,
  Fingerprint,
  FlaskConical,
  GitBranch,
  Home,
  Landmark,
  Layers3,
  Link2,
  LockKeyhole,
  Minus,
  Plane,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  allocation,
  balances,
  formatINR,
  history,
  hypotheticalValue,
  monthlySpend,
  spending,
  travelRedemption,
  trip,
} from "@/lib/demo-math";
import { useFinances } from "./financial-context";
const modules = [
  { name: "Home", icon: Home },
  { name: "Banking", icon: Landmark },
  { name: "Spending", icon: Wallet },
  { name: "Investments", icon: TrendingUp },
  { name: "Cards & Rewards", icon: CreditCard },
  { name: "Trips & Goals", icon: Plane },
] as const;
type Module = (typeof modules)[number]["name"];
const cx = (v: boolean, name: string) => (v ? name : "");
const { props: heroImage } = getImageProps({
  src: "/media/hero-filament.png",
  alt: "",
  width: 1896,
  height: 830,
  quality: 50,
  sizes: "(max-width: 1500px) calc(100vw - 96px), 1280px",
});
export function Reveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 1, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.7 }}
    >
      {children}
    </motion.div>
  );
}
export function ConnectedRecords() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 90%", "center 45%"],
  });
  const leftX = useTransform(scrollYProgress, [0, 1], [-45, 0]);
  const rightX = useTransform(scrollYProgress, [0, 1], [45, 0]);
  const lift = useTransform(scrollYProgress, [0, 1], [30, 0]);
  const line = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section className="connections-story section-wrap" ref={ref}>
      <div className="connection-title">
        <p className="eyebrow">CONTEXT IS THE CONNECTION</p>
        <h2>
          From a number.
          <br />
          <span>To something you understand.</span>
        </h2>
        <p>Follow one payment from its source to the plan it belongs to.</p>
      </div>
      <div className="connection-stage">
        <motion.div
          className="connection-thread"
          style={{ scaleX: line }}
          aria-hidden="true"
        />
        <motion.article
          className="connection-node"
          style={{ x: leftX, y: lift }}
        >
          <div className="node-icon">
            <FileText size={19} />
          </div>
          <span className="micro">THE SOURCE</span>
          <h3>Flight booking</h3>
          <SourceRow label="Flight payment" value="₹85,000" />
          <p>A dated record of what was paid.</p>
        </motion.article>
        <motion.article
          className="connection-node connection-center"
          style={{ y: lift }}
        >
          <div className="node-icon">
            <Link2 size={19} />
          </div>
          <span className="micro">THE RELATIONSHIP</span>
          <h3>One payment. Linked.</h3>
          <SourceRow label="Booking → Payment" value="PAY-01" />
          <p>Connected evidence, counted once.</p>
        </motion.article>
        <motion.article
          className="connection-node"
          style={{ x: rightX, y: lift }}
        >
          <div className="node-icon">
            <Plane size={19} />
          </div>
          <span className="micro">THE MEANING</span>
          <h3>Your Japan trip</h3>
          <SourceRow label="Flights" value="Paid ₹85,000" />
          <p>A plan grounded in your records.</p>
        </motion.article>
      </div>
    </section>
  );
}
function Morph() {
  const [word, setWord] = useState(0);
  const reduced = useReducedMotion();
  const words = ["Connected.", "Understood.", "In focus."];
  useEffect(() => {
    if (reduced) return;
    const interval = setInterval(() => {
      if (!document.hidden) setWord((w) => (w + 1) % 3);
    }, 4800);
    return () => clearInterval(interval);
  }, [reduced]);
  return (
    <span className="morph-line" aria-hidden="true">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={word}
          initial={{ y: "105%", filter: "blur(6px)" }}
          animate={{ y: 0, filter: "blur(0px)" }}
          exit={{ y: "-105%", filter: "blur(6px)" }}
          transition={{ duration: 0.55 }}
        >
          {words[word]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
export function HeroExperience() {
  const target = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 90]);
  return (
    <section className="hero section-wrap" ref={target}>
      <motion.div className="hero-filament" style={{ y }} aria-hidden="true">
        <picture>
          <source
            media="(min-width: 761px)"
            srcSet={heroImage.srcSet}
            sizes={heroImage.sizes}
          />
          <Image
            src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
            alt=""
            width={1896}
            height={830}
            unoptimized
            loading="eager"
            fetchPriority="high"
          />
        </picture>
      </motion.div>
      <div className="hero-intro">
        <div>
          <p className="eyebrow">
            <span className="status-dot" /> YOUR MONEY. YOUR PERSPECTIVE.
          </p>
          <h1>
            <span className="sr-only">Your financial life. Connected.</span>
            <span aria-hidden="true">Your financial life.</span>
            <Morph />
          </h1>
        </div>
        <div className="hero-copy">
          <p>
            Your accounts, investments, rewards and plans.
            <br className="desktop-break" /> One workspace that makes the
            connections.
          </p>
          <div className="actions">
            <a className="button" href="#workspace">
              Explore the workspace <ArrowDown size={16} />
            </a>
            <a className="text-link" href="#spending">
              See how it works <ArrowRight size={16} />
            </a>
          </div>
        </div>
      </div>
      <motion.div
        initial={{ opacity: 1, y: 24, rotateX: 3 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.9, delay: 0.15 }}
        className="workspace-entrance"
      >
        <Workspace />
      </motion.div>
      <div className="hero-caption">
        <span>
          <Fingerprint size={15} /> Personal finance, with a sense of ownership.
        </span>
        <span>Every balance has a source. Every plan has a place.</span>
      </div>
    </section>
  );
}
export function Workspace() {
  const [active, setActive] = useState<Module>("Home");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const uid = useId();
  const views: Record<Module, React.ReactNode> = {
    Home: <HomeView />,
    Banking: <BankingView />,
    Spending: <StatementReview compact />,
    Investments: <InvestmentView compact />,
    "Cards & Rewards": <RewardsView compact />,
    "Trips & Goals": <TripView compact />,
  };
  const headings: Record<Module, string> = {
    Home: "Your money, in perspective.",
    Banking: "Every account, accounted for.",
    Spending: "October, understood.",
    Investments: "Know what you own.",
    "Cards & Rewards": "Give your points a purpose.",
    "Trips & Goals": "A place for the plans ahead.",
  };
  return (
    <div
      id="workspace"
      className="workspace"
      aria-label="MYRITH interactive workspace"
    >
      <div className="workspace-top">
        <span className="workspace-brand">
          <Layers3 size={17} /> Personal workspace
        </span>
        <span className="workspace-date">
          12 November 2026 <span className="avatar">RS</span>
        </span>
      </div>
      <div
        className="workspace-tabs"
        role="tablist"
        aria-label="Workspace modules"
      >
        {modules.map(({ name, icon: Icon }, i) => (
          <button
            type="button"
            key={name}
            role="tab"
            id={`${uid}-tab-${i}`}
            aria-controls={`${uid}-panel`}
            aria-selected={active === name}
            tabIndex={active === name ? 0 : -1}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            onClick={() => setActive(name)}
            onKeyDown={(e) => {
              let next = i;
              if (e.key === "ArrowRight") next = (i + 1) % modules.length;
              else if (e.key === "ArrowLeft")
                next = (i - 1 + modules.length) % modules.length;
              else if (e.key === "Home") next = 0;
              else if (e.key === "End") next = modules.length - 1;
              else return;
              e.preventDefault();
              setActive(modules[next].name);
              tabRefs.current[next]?.focus();
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      <label className="module-select">
        <span>Explore your workspace</span>
        <select
          aria-label="Workspace module"
          value={active}
          onChange={(e) => setActive(e.target.value as Module)}
        >
          {modules.map((m) => (
            <option key={m.name}>{m.name}</option>
          ))}
        </select>
      </label>
      <div
        className="workspace-body"
        role="tabpanel"
        id={`${uid}-panel`}
        aria-labelledby={`${uid}-tab-${modules.findIndex((m) => m.name === active)}`}
        tabIndex={0}
      >
        <div className="workspace-heading">
          <div>
            <span className="micro">{active.toUpperCase()}</span>
            <h2>{headings[active]}</h2>
          </div>
          <span className="small-muted">
            <span className="status-dot" /> Records with context
          </span>
        </div>

        <motion.div
          key={active}
          initial={{ y: 6 }}
          animate={{ opacity: 1, y: 0 }}

          transition={{ duration: 0.18 }}
        >
          {views[active]}
        </motion.div>
      </div>
      <div className="workspace-bottom">
        <span>
          <LockKeyhole size={12} /> Your financial world, kept together.
        </span>
        <Link href="/#tywin">
          <Sparkles size={13} /> Ask Tywin <ChevronRight size={13} />
        </Link>
      </div>
    </div>
  );
}
function Stat({
  label,
  value,
  detail,
  accent = false,
}: {
  label: string;
  value: string;
  detail?: string;
  accent?: boolean;
}) {
  return (
    <div className={`stat ${cx(accent, "stat-primary")}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
function SourceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="source-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function HistoryChart({
  projection,
  years = 10,
  rate = 8,
}: {
  projection?: boolean;
  years?: number;
  rate?: number;
}) {
  const [selected, setSelected] = useState(5);
  const id = useId().replace(/:/g, "");
  const values = projection
    ? Array.from({ length: 6 }, (_, i) =>
        hypotheticalValue(100000, rate / 100, Math.round((years * i) / 5)),
      )
    : history.map((h) => h.value);
  const min = projection ? 80000 : 1350000;
  const max = projection ? Math.max(...values) * 1.12 : 1700000;
  const coords = values.map((v, i) =>
    [20 + i * 84, 140 - ((v - min) / (max - min)) * 115].map((n) =>
      Number(n.toFixed(2)),
    ),
  );
  const path = coords.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
  return (
    <div className="history-chart">
      <div className="chart-readout">
        <span>
          {projection
            ? "Hypothetical value"
            : `${history[selected].month} 2026 · recorded value`}
        </span>
        <strong>{formatINR(values[projection ? 5 : selected])}</strong>
        {!projection && (
          <span className="jade">Historical portfolio value</span>
        )}
      </div>
      <svg
        preserveAspectRatio="none"
        viewBox="0 0 460 168"
        role="img"
        aria-label={
          projection
            ? `Hypothetical growth from one lakh rupees over ${years} years at ${rate} percent`
            : "Portfolio history, May to October 2026: 14.2, 14.8, 14.6, 15.3, 15.8 and 16.4 lakh rupees"
        }
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={projection ? "#e79a94" : "#8fae9c"}
              stopOpacity=".2"
            />
            <stop offset="100%" stopColor="#252b30" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[35, 85, 140].map((y) => (
          <line
            key={y}
            x1="20"
            x2="440"
            y1={y}
            y2={y}
            stroke="#454c50"
            strokeDasharray="3 5"
          />
        ))}
        <path d={`${path} L440,155 L20,155 Z`} fill={`url(#${id})`} />
        <motion.path
          d={path}
          fill="none"
          stroke={projection ? "#e79a94" : "#8fae9c"}
          strokeWidth="2.5"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.3 }}
        />
        {coords.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={(projection ? i === 5 : selected === i) ? 4 : 2}
            fill={projection ? "#e79a94" : "#8fae9c"}
            stroke="#252b30"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="chart-months">
        {values.map((_, i) =>
          projection ? (
            <span key={i}>{Math.round((years * i) / 5)}y</span>
          ) : (
            <button
              type="button"
              key={i}
              aria-label={`Portfolio value for ${history[i].month}`}
              aria-pressed={selected === i}
              onClick={() => setSelected(i)}
            >
              {history[i].month}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
function HomeView() {
  const [mobileDetail, setMobileDetail] = useState("Overview");
  const [source, setSource] = useState("Net worth");
  const [show, setShow] = useState(true);
  const assets = balances.banking + balances.investments + balances.other;
  return (
    <>
      <div className="stat-grid">
        <Stat
          label="Net worth"
          value={formatINR(assets - balances.liabilities)}
          detail="Assets less liabilities"
          accent
        />
        <Stat
          label="Total assets"
          value={formatINR(assets)}
          detail="Across 3 asset groups"
        />
        <Stat
          label="Liabilities"
          value={formatINR(balances.liabilities)}
          detail="Outstanding balance"
        />
        <div className="source-action">
          <button
            className="quiet-button"
            aria-expanded={show}
            onClick={() => setShow(!show)}
          >
            <GitBranch size={15} />
            {show ? "Hide sources" : "View sources"}
          </button>
          <span>Last confirmed · 12 Nov</span>
        </div>
      </div>
      <div className="overview-switch" aria-label="Overview details">
        {["Overview", "Accounts", "Sources"].map((detail) => (
          <button
            key={detail}
            aria-pressed={mobileDetail === detail}
            onClick={() => {
              setMobileDetail(detail);
              if (detail === "Sources") setShow(true);
            }}
          >
            {detail}
          </button>
        ))}
      </div>
      <div
        className={`home-grid mobile-${mobileDetail.toLowerCase()} ${cx(!show, "sources-hidden")}`}
      >
        <div className="panel chart-panel">
          <div className="panel-heading">
            <span>
              <TrendingUp size={15} /> Investments
            </span>
            <span className="micro">HISTORY</span>
          </div>
          <HistoryChart />
        </div>
        <div className="panel accounts-panel">
          <div className="panel-heading">
            <span>
              <Landmark size={15} /> Banking
            </span>
            <span>2 accounts</span>
          </div>
          <button
            className="account-row"
            onClick={() => {
              setSource("Everyday account");
              setMobileDetail("Sources");
              setShow(true);
            }}
          >
            <span className="account-icon">
              <Wallet size={17} />
            </span>
            <span>
              <strong>Everyday account</strong>
              <small>HDFC Bank · Savings</small>
            </span>
            <b>₹2,40,000</b>
            <ChevronRight size={14} />
          </button>
          <button
            className="account-row"
            onClick={() => {
              setSource("Reserve deposit");
              setMobileDetail("Sources");
              setShow(true);
            }}
          >
            <span className="account-icon">
              <Landmark size={17} />
            </span>
            <span>
              <strong>Reserve deposit</strong>
              <small>ICICI Bank · Fixed deposit</small>
            </span>
            <b>₹6,00,000</b>
            <ChevronRight size={14} />
          </button>
          <div className="account-note">
            <CircleCheck size={14} />
            <span>
              Balances include source dates.
              <br />
              You know what you’re looking at.
            </span>
          </div>
        </div>
        {show && (
          <aside
            className={`panel source-panel ${source === "Net worth" ? "net-worth-sources" : ""}`}
          >
            <div className="panel-heading">
              <span>
                <GitBranch size={15} /> Behind the number
              </span>
              <span className="status-dot" />
            </div>
            <span className="micro">{source.toUpperCase()}</span>
            <strong className="source-value">
              {source === "Net worth"
                ? "₹24,80,000"
                : source === "Everyday account"
                  ? "₹2,40,000"
                  : "₹6,00,000"}
            </strong>
            {source === "Net worth" ? (
              <>
                <SourceRow label="Banking" value="₹8,40,000" />
                <SourceRow label="Investments" value="₹16,40,000" />
                <SourceRow label="Other assets" value="₹2,50,000" />
                <SourceRow label="Less liabilities" value="− ₹2,50,000" />
              </>
            ) : (
              <>
                <SourceRow label="Owner" value="Rachit" />
                <SourceRow
                  label="Source"
                  value={
                    source === "Everyday account"
                      ? "Account statement"
                      : "Deposit record"
                  }
                />
                <SourceRow label="Confirmed" value="12 Nov 2026" />
                <button
                  className="text-link"
                  onClick={() => setSource("Net worth")}
                >
                  Back to net worth <ArrowRight size={13} />
                </button>
              </>
            )}
            <p className="source-foot">
              <FileText size={13} /> Banking · 12 Nov / Portfolio · 31 Oct
            </p>
          </aside>
        )}
      </div>
    </>
  );
}
function BankingView() {
  const [selected, setSelected] = useState(0);
  return (
    <div className="module-two-column">
      <div>
        <div className="stat-grid two">
          <Stat
            label="Accounts & deposits"
            value="₹8,40,000"
            detail="Owned by Rachit"
            accent
          />
          <Stat
            label="Immediately accessible"
            value="₹2,40,000"
            detail="Savings balance"
          />
        </div>
        {["Everyday account", "Reserve deposit"].map((name, i) => (
          <button
            key={name}
            className={`bank-record ${cx(selected === i, "selected")}`}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            <Landmark size={20} />
            <span>
              <strong>{name}</strong>
              <small>
                {i ? "ICICI Bank · Fixed deposit" : "HDFC Bank · Savings"}
              </small>
            </span>
            <b>{i ? "₹6,00,000" : "₹2,40,000"}</b>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <aside className="panel detail-panel">
        <p className="eyebrow">ACCOUNT DETAILS</p>
        <h3>{selected ? "Reserve deposit" : "Everyday account"}</h3>
        <SourceRow label="Owner" value="Rachit" />
        <SourceRow
          label="Record type"
          value={selected ? "Fixed deposit" : "Savings account"}
        />
        <SourceRow
          label="Confirmed balance"
          value={selected ? "₹6,00,000" : "₹2,40,000"}
        />
        <SourceRow label="Source date" value="12 Nov 2026" />
        <SourceRow
          label={selected ? "Contractual maturity" : "Statement period"}
          value={selected ? "18 Feb 2027" : "October 2026"}
        />
        <p className="fine-print">
          The deposit is included in banking assets once. Source dates travel
          with every balance.
        </p>
      </aside>
    </div>
  );
}
export function StatementReview({ compact = false }: { compact?: boolean }) {
  const [stage, setStage] = useState(compact ? 2 : 1);
  const { resolved, setResolved } = useFinances();
  const [filter, setFilter] = useState("All spending");
  return (
    <div className={`statement-view ${cx(compact, "compact")}`}>
      <div className="workflow-tabs" aria-label="Statement workflow">
        {[
          "Monthly statements",
          "Review & reconcile",
          "Understand the month",
        ].map((name, i) => (
          <button
            key={name}
            aria-pressed={stage === i}
            onClick={() => setStage(i)}
          >
            <span>{i + 1}</span>
            {name}
          </button>
        ))}
      </div>
      <div className="statement-content">
        <div className="statement-main">
          {stage === 0 ? (
            <>
              <div className="document-tile">
                <FileText size={28} />
                <div>
                  <h3>Your month starts here.</h3>
                  <p>Bank and card statements, together inside Spending.</p>
                </div>
              </div>
              <div className="statement-file">
                <FileText size={17} />
                <span>HDFC_Bank_October_2026.pdf</span>
                <span className="jade">Ready to review</span>
              </div>
              <div className="statement-file">
                <FileText size={17} />
                <span>INFINIA_October_2026.csv</span>
                <span className="jade">Ready to review</span>
              </div>
              <button className="button" onClick={() => setStage(1)}>
                Review statements <ArrowRight size={15} />
              </button>
            </>
          ) : stage === 1 ? (
            <>
              <div className="panel-heading">
                <span>October statement review</span>
                <span className="micro">31 OCT 2026</span>
              </div>
              <div className="review-row">
                <span className="review-icon">
                  <ArrowDownLeft size={16} />
                </span>
                <span>
                  <strong>Card repayment</strong>
                  <small>HDFC Bank → INFINIA</small>
                </span>
                <b>₹15,000</b>
                <span className="tag">Settlement</span>
              </div>
              <div className="review-row">
                <span className="review-icon">
                  <ArrowRight size={16} />
                </span>
                <span>
                  <strong>Between your accounts</strong>
                  <small>Everyday → Savings</small>
                </span>
                <b>₹10,000</b>
                <span className="tag">Transfer</span>
              </div>
              <div className="review-row duplicate">
                <span className="review-icon">
                  <Layers3 size={16} />
                </span>
                <span>
                  <strong>
                    {resolved
                      ? "Travel purchase retained once"
                      : "Same purchase, two sources"}
                  </strong>
                  <small>
                    {resolved
                      ? "Duplicate excluded from spending"
                      : "Bank entry + card statement · ₹12,400"}
                  </small>
                </span>
                {resolved ? (
                  <span className="tag jade">
                    <Check size={13} /> Resolved
                  </span>
                ) : (
                  <button
                    className="quiet-button"
                    onClick={() => setResolved(true)}
                  >
                    Keep one entry <Check size={14} />
                  </button>
                )}
              </div>
              <p className="fine-print">
                Repayments and transfers don’t inflate spending. A duplicate is
                counted once.
              </p>
            </>
          ) : (
            <>
              <label className="filter-label">
                Category
                <select
                  aria-label="Spending category"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {["All spending", ...spending.map((s) => s.name)].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <div className="spend-bars">
                {spending
                  .filter((s) => filter === "All spending" || filter === s.name)
                  .map((s, i) => (
                    <div key={s.name}>
                      <span>{s.name}</span>
                      <b>{formatINR(s.amount)}</b>
                      <div>
                        <motion.span
                          initial={{ width: 0 }}
                          whileInView={{
                            width: `${(s.amount / 12500) * 100}%`,
                          }}
                          viewport={{ once: true }}
                          style={{ background: allocation[i].color }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </>
          )}
        </div>
        <aside className="statement-summary">
          <span className="micro">OCTOBER SPENDING</span>
          <strong>{formatINR(monthlySpend)}</strong>
          <p>Purchases that belong to this month.</p>
          <div className="summary-line">
            <span>Card repayment</span>
            <span>Excluded</span>
          </div>
          <div className="summary-line">
            <span>Own-account transfer</span>
            <span>Excluded</span>
          </div>
          <div className="summary-line">
            <span>Duplicate entry</span>
            <span>{resolved ? "Resolved" : "Held for review"}</span>
          </div>
          <div className="mini-connected">
            <CircleCheck size={16} /> One month. One clear total.
          </div>
          {stage !== 2 && (
            <button className="text-link" onClick={() => setStage(2)}>
              See the breakdown <ArrowRight size={14} />
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
export function InvestmentView({ compact = false }: { compact?: boolean }) {
  const [asset, setAsset] = useState(0);
  return (
    <div className={`investment-view ${cx(compact, "compact")}`}>
      <div className="panel chart-panel">
        <div className="panel-heading">
          <span>Portfolio over time</span>
          <span className="micro">MAY — OCT 2026</span>
        </div>
        <HistoryChart />
      </div>
      <div className="holdings">
        <div className="panel-heading">
          <span>What you own</span>
          <span>₹16,40,000</span>
        </div>
        <div className="allocation-strip" aria-hidden="true">
          {allocation.map((a) => (
            <span
              key={a.name}
              style={{ width: `${a.percent}%`, background: a.color }}
            />
          ))}
        </div>
        {allocation.map((a, i) => (
          <button
            key={a.name}
            aria-pressed={asset === i}
            className={`holding-row ${cx(asset === i, "selected")}`}
            onClick={() => setAsset(i)}
          >
            <span className="color-dot" style={{ background: a.color }} />
            <span>{a.name}</span>
            <small>{a.percent}%</small>
            <strong>{formatINR(a.value)}</strong>
            <ChevronRight size={13} />
          </button>
        ))}
        <div className="holding-detail">
          <span>{allocation[asset].name} · source confirmed 31 Oct 2026</span>
          <p>
            {
              [
                "Equity holdings and funds reconciled by instrument. One holding, even when two sources report it.",
                "Debt funds and securities, at their recorded valuation.",
                "Cash held within investment accounts. Separate from your banking balances.",
                "Gold holdings, at the recorded valuation date.",
              ][asset]
            }
          </p>
        </div>
      </div>
    </div>
  );
}
const infiniaTerms =
  "https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/personal-banking/discover-products/cards/credit-cards/infinia-credit-card/rewards-points-program-terms-and-conditions.pdf";
export function RewardsView({ compact = false }: { compact?: boolean }) {
  const [points, setPoints] = useState(3000);
  const reduced = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(pointerX, { stiffness: 180, damping: 24 });
  const rotateY = useSpring(pointerY, { stiffness: 180, damping: 24 });
  const result = travelRedemption(points, 500000);
  return (
    <div className={`rewards-view ${cx(compact, "compact")}`}>
      <div className="card-side">
        <motion.div
          className="card-art"
          style={{ rotateX, rotateY }}
          onPointerMove={(e) => {
            if (reduced || e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            pointerX.set(-((e.clientY - r.top) / r.height - 0.5) * 10);
            pointerY.set(((e.clientX - r.left) / r.width - 0.5) * 12);
          }}
          onPointerLeave={() => {
            pointerX.set(0);
            pointerY.set(0);
          }}
        >
          <Image
            src="/media/infinia-metal.png"
            alt="Illustration of the graphite HDFC Bank INFINIA Metal card"
            width={1536}
            height={1024}
            sizes="(max-width: 700px) 340px, 480px"
          />
        </motion.div>
        <div className="card-caption">
          <span>HDFC Bank</span>
          <strong>INFINIA Metal</strong>
          <span>Currency: Reward Points</span>
        </div>
      </div>
      <div className="redemption-panel">
        <p className="eyebrow">
          <CreditCard size={14} /> CARDS & REWARDS
        </p>
        <h3>Same points. Different possibilities.</h3>
        <div className="points-control">
          <label htmlFor={compact ? "workspace-points" : "story-points"}>
            Reward Points to compare{" "}
            <strong>{points.toLocaleString("en-IN")}</strong>
          </label>
          <input
            id={compact ? "workspace-points" : "story-points"}
            aria-label="Reward Points to compare"
            type="range"
            min="1000"
            max="9000"
            step="1000"
            value={points}
            onChange={(e) => setPoints(Number(e.target.value))}
          />
          <div className="point-presets">
            {[1000, 3000, 9000].map((p) => (
              <button
                key={p}
                aria-pressed={points === p}
                onClick={() => setPoints(p)}
              >
                {p.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </div>
        <div className="conversion-route">
          <span>Reward Points</span>
          <motion.span
            key={points}
            initial={{ x: -15, opacity: 1 }}
            animate={{ x: 0, opacity: 1 }}
          >
            <ArrowRight size={22} />
          </motion.span>
          <span>SmartBuy flights & hotels</span>
        </div>
        <div className="redemption-values" aria-live="polite">
          <div>
            <span>Eligible travel value</span>
            <strong>{formatINR(result.valuePaise / 100)}</strong>
            <small>₹1 per point used</small>
          </div>
          <div>
            <span>Statement cashback</span>
            <strong>
              {result.cashbackEligible
                ? `Up to ${formatINR(result.cashbackPaise / 100)}`
                : "Min. 1,665 RP"}
            </strong>
            <small>
              {result.cashbackEligible
                ? "Up to ₹0.30 per point"
                : "Below cashback minimum"}
            </small>
          </div>
        </div>
        <div className="booking-cap">
          <SourceRow label="Eligible booking" value="₹5,000" />
          <SourceRow
            label={`Points used (${result.usedPoints.toLocaleString("en-IN")} RP)`}
            value={formatINR(result.valuePaise / 100)}
          />
          <SourceRow
            label="Remaining fare to pay"
            value={formatINR(result.payablePaise / 100)}
          />
          {result.remainingPoints > 0 && (
            <p className="jade">
              {result.remainingPoints.toLocaleString("en-IN")} points remain in
              your wallet.
            </p>
          )}
        </div>
        <p className="fine-print">
          Points cover up to 70% of an eligible booking. Taxes, fees,
          availability and issuer conditions apply. Travel value is distinct
          from cashback.{" "}
          <a href={infiniaTerms} target="_blank" rel="noreferrer">
            Issuer terms <ArrowUpRight size={11} />
          </a>{" "}
          ·{" "}
          <a
            href="https://www.hdfc.bank.in/credit-cards/infinia-credit-card"
            target="_blank"
            rel="noreferrer"
          >
            Value rates
          </a>{" "}
          ·{" "}
          <a
            href="https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/forms-centre/credit-cards/Rewards%20Redemption%20Form.pdf"
            target="_blank"
            rel="noreferrer"
          >
            Cashback minimum
          </a>{" "}
          · checked 13 Nov 2026.
        </p>
      </div>
    </div>
  );
}
export function TripView({ compact = false }: { compact?: boolean }) {
  const [booking, setBooking] = useState(0);
  const { budget, setBudget, linked } = useFinances();
  return (
    <div className={`trip-view ${cx(compact, "compact")}`}>
      <div className="trip-cover">
        <Image
          src="/media/japan-evening.png"
          alt="Illustrative Japanese street at dusk, with warm lanterns reflected in the rain"
          width={1536}
          height={1024}
          sizes="(max-width: 700px) 600px, 460px"
        />
        <div>
          <span className="eyebrow">SAVED TRIP / SPRING 2027</span>
          <h3>Japan, at your pace.</h3>
          <span>Tokyo → Kyoto → Osaka · 12 days</span>
        </div>
      </div>
      <div className="trip-finances">
        <div className="trip-budget-head">
          <div>
            <span className="micro">TRIP BUDGET</span>
            <strong>{formatINR(budget)}</strong>
          </div>
          <div className="budget-adjust">
            <button
              className="icon-button"
              aria-label="Reduce trip budget by 25000"
              disabled={budget <= 150000}
              onClick={() => setBudget(budget - 25000)}
            >
              <Minus size={15} />
            </button>
            <button
              className="icon-button"
              aria-label="Increase trip budget by 25000"
              disabled={budget >= 500000}
              onClick={() => setBudget(budget + 25000)}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
        <div
          className="trip-meter"
          role="img"
          aria-label={`Paid 85000, committed 40000, unallocated ${budget - trip.paid - trip.committed} rupees`}
        >
          <span style={{ width: `${(trip.paid / budget) * 100}%` }} />
          <span style={{ width: `${(trip.committed / budget) * 100}%` }} />
        </div>
        <div className="trip-totals">
          <div>
            <span>
              <i className="color-dot jade-bg" /> Paid
            </span>
            <strong>₹85,000</strong>
          </div>
          <div>
            <span>
              <i className="color-dot coral-bg" /> Committed
            </span>
            <strong>₹40,000</strong>
          </div>
          <div>
            <span>Unallocated</span>
            <strong>{formatINR(budget - trip.paid - trip.committed)}</strong>
          </div>
        </div>
        <div className="booking-list">
          {["Return flights · Delhi ↔ Tokyo", "Kyoto stay · 4 nights"].map(
            (b, i) => (
              <button
                key={b}
                aria-pressed={booking === i}
                onClick={() => setBooking(i)}
                className={cx(booking === i, "selected")}
              >
                <span>
                  {i ? <Home size={16} /> : <Plane size={16} />}
                  {b}
                </span>
                <span className={i ? "coral" : "jade"}>
                  {i ? "Committed" : "Paid"}
                  <ChevronRight size={14} />
                </span>
              </button>
            ),
          )}
        </div>
        <div className="booking-detail">
          <Link2 size={15} />
          <span>
            {booking
              ? "Hotel reservation · ₹40,000 outstanding. Included in committed, not paid."
              : "Flight booking → payment PAY-01 · ₹85,000. Included in paid once."}
          </span>
        </div>
        {linked && (
          <p className="fine-print jade">
            <Check size={12} /> September statement entry linked to PAY-01.
          </p>
        )}
        <Link className="text-link" href="/#tywin">
          Ask Tywin about this trip <Sparkles size={14} />
        </Link>
      </div>
    </div>
  );
}
export function TywinExperience() {
  const { budget, setLinked, resolved } = useFinances();
  const [question, setQuestion] = useState(0);
  const [sources, setSources] = useState(false);
  const [proposal, setProposal] = useState<
    "closed" | "review" | "approved" | "rejected"
  >("closed");
  const prompts = [
    "Where does my Japan budget stand?",
    "What counts as October spending?",
    "What makes up my portfolio?",
  ];
  const answers = [
    <>
      <strong>
        {formatINR(budget - trip.paid - trip.committed)} is still unallocated.
      </strong>
      <p>
        Your {formatINR(budget)} Japan budget includes ₹85,000 already paid for
        flights and ₹40,000 committed to your Kyoto stay.
      </p>
      <p>
        The flight payment is recorded once. The hotel commitment is separate
        from money already paid.
      </p>
    </>,
    <>
      <strong>October spending comes to ₹42,850.</strong>
      <p>
        The ₹15,000 card repayment settles existing spending. The ₹10,000
        transfer moves money between your own accounts. Neither is a new
        purchase.
      </p>
      <p>
        {resolved
          ? "The repeated ₹12,400 travel entry has been resolved and counted once."
          : "The repeated ₹12,400 travel entry is held apart so it does not inflate the total."}
      </p>
    </>,
    <>
      <strong>Your recorded portfolio is ₹16,40,000.</strong>
      <p>
        Equity is 45%, debt 25%, investment-account cash 20%, and gold 10%,
        based on holdings confirmed on 31 October.
      </p>
      <p>
        This is your recorded position. Hypothetical future values belong in
        Wealth Lab.
      </p>
    </>,
  ];
  return (
    <div className="tywin-experience">
      <div className="tywin-sidebar">
        <div className="tywin-symbol">
          <Sparkles size={28} />
        </div>
        <h3>
          A better question.
          <br />A grounded answer.
        </h3>
        <p>
          Tywin works across the context you allow, with evidence you can
          inspect.
        </p>
        <div className="question-chips" aria-label="Questions for Tywin">
          {prompts.map((p, i) => (
            <button
              aria-pressed={question === i}
              key={p}
              onClick={() => {
                setQuestion(i);
                setProposal("closed");
              }}
            >
              <span>{p}</span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </div>
        <span className="small-muted">
          <ShieldCheck size={14} /> Optional intelligence. Your choice of
          provider.
        </span>
      </div>
      <div className="tywin-answer">
        <div className="assistant-label">
          <Sparkles size={16} />
          <strong>Tywin</strong>
          <span>Context, connected.</span>
        </div>

        <motion.div
          key={question}
          initial={{ y: 8 }}
          animate={{ opacity: 1, y: 0 }}

          className="answer-body"
        >
          {answers[question]}
        </motion.div>

        <div className="tool-trace">
          <CircleCheck size={14} />
          {
            [
              "Trips → Bookings → Payments",
              "Spending → Statements → Reconciliation",
              "Investments → Holdings → Source dates",
            ][question]
          }
        </div>
        <button
          className="text-link"
          aria-expanded={sources}
          onClick={() => setSources(!sources)}
        >
          <FileText size={14} />
          {sources ? "Hide evidence" : "Inspect evidence"}
          <ChevronRight size={14} />
        </button>
        {sources && (
          <div className="evidence-box">
            {question === 0 ? (
              <>
                <SourceRow
                  label="Japan plan"
                  value={`Budget ${formatINR(budget)}`}
                />
                <SourceRow label="Flight · PAY-01" value="Paid ₹85,000" />
                <SourceRow label="Kyoto booking" value="Committed ₹40,000" />
              </>
            ) : question === 1 ? (
              <>
                <SourceRow label="October purchases" value="₹42,850" />
                <SourceRow
                  label="Repayment / transfer"
                  value="₹15,000 / ₹10,000"
                />
              </>
            ) : (
              <>
                {allocation.map((a) => (
                  <SourceRow
                    key={a.name}
                    label={a.name}
                    value={formatINR(a.value)}
                  />
                ))}
              </>
            )}
            <small>Record dates: banking 12 Nov / holdings 31 Oct 2026.</small>
          </div>
        )}
        {question === 0 && (
          <div className="proposal-area">
            {proposal === "closed" ? (
              <button
                className="quiet-button"
                onClick={() => setProposal("review")}
              >
                <Link2 size={14} /> Review a proposed record link{" "}
                <ArrowRight size={14} />
              </button>
            ) : proposal === "review" ? (
              <div className="proposal">
                <div className="panel-heading">
                  <span>YOUR APPROVAL REQUIRED</span>
                  <LockKeyhole size={14} />
                </div>
                <h4>Link the September entry to your flight payment?</h4>
                <p>
                  Before: September statement entry has no booking link.
                  <br />
                  After: associated with existing payment PAY-01.
                </p>
                <p className="jade">
                  No new payment. Recorded paid stays ₹85,000.
                </p>
                <div className="actions">
                  <button
                    className="button"
                    onClick={() => {
                      setProposal("approved");
                      setLinked(true);
                    }}
                  >
                    <Check size={14} /> Approve link
                  </button>
                  <button
                    className="quiet-button"
                    onClick={() => setProposal("rejected")}
                  >
                    <X size={14} /> Reject
                  </button>
                </div>
              </div>
            ) : (
              <div className="proposal-result" role="status">
                <CircleCheck size={17} />
                <span>
                  {proposal === "approved"
                    ? "Link approved. Recorded paid remains ₹85,000."
                    : "Proposal rejected. No record changed."}
                </span>
                <button
                  className="text-link"
                  onClick={() => {
                    setProposal("closed");
                    setLinked(false);
                  }}
                >
                  Reset
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export function WealthExperience() {
  const [years, setYears] = useState(10);
  const [rate, setRate] = useState(8);
  const value = hypotheticalValue(100000, rate / 100, years);
  return (
    <div className="wealth-experience">
      <div className="lab-controls">
        <p className="eyebrow">
          <FlaskConical size={15} /> WEALTH LAB
        </p>
        <h3>
          What if, with
          <br />
          the assumptions visible.
        </h3>
        <p>
          Give possibilities their own space. Keep your actual financial record
          grounded in what you own.
        </p>
        <SourceRow label="Starting amount" value="₹1,00,000" />
        <label>
          Duration <strong>{years} years</strong>
          <input
            aria-label="Hypothetical duration in years"
            type="range"
            min="1"
            max="30"
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          />
        </label>
        <label>
          Annual return assumption <strong>{rate}%</strong>
          <input
            aria-label="Hypothetical annual return"
            type="range"
            min="0"
            max="15"
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="lab-output">
        <div className="panel-heading">
          <span>Hypothetical compound growth</span>
          <span className="tag coral">SCENARIO</span>
        </div>
        <HistoryChart projection years={years} rate={rate} />
        <div className="lab-outcome" aria-live="polite">
          <span>
            After {years} years at {rate}% annually
          </span>
          <strong>{formatINR(value)}</strong>
        </div>
        <p className="fine-print">
          Mathematical illustration, not a forecast or investment advice.
          Assumes annual compounding and a constant return. No added
          contributions; taxes, fees and inflation are excluded. Actual returns
          vary and can be negative.
        </p>
      </div>
    </div>
  );
}
export function StoryHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="story-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <p>{children}</p>
    </div>
  );
}
export function Closing() {
  return (
    <section className="closing section-wrap">
      <Reveal>
        <span className="eyebrow">A LITTLE MORE PERSPECTIVE.</span>
        <h2>
          Your money has a story.
          <br />
          <span>See how it fits together.</span>
        </h2>
        <div className="actions">
          <Link className="button" href="/#workspace">
            Explore the workspace <ArrowUpRight size={16} />
          </Link>
          <Link className="text-link" href="/features">
            Meet the whole product <ArrowRight size={16} />
          </Link>
        </div>
      </Reveal>
    </section>
  );
}
export function Questions() {
  return (
    <div className="questions">
      {[
        [
          "Do I have to log every purchase?",
          "Start with your monthly bank and card statements inside Spending. Review categories, repayments, transfers and duplicate entries together, then see a clear picture of the month.",
        ],
        [
          "How do the modules connect?",
          "Accounts, holdings, rewards and saved plans share context while keeping their own records. A trip can reference an existing payment without counting it twice. Every balance keeps its source date.",
        ],
        [
          "Is Tywin required?",
          "Tywin is optional. The financial workspace stands on its own. Choose which records an assistant can access and review proposed record changes before approving them.",
        ],
        [
          "Where do future scenarios belong?",
          "Wealth Lab keeps hypothetical growth, contributions and other assumptions separate from your recorded finances. Portfolio history shows actual dated records; scenario values remain in the Lab.",
        ],
      ].map(([q, a]) => (
        <details key={q}>
          <summary>
            {q}
            <Plus size={18} />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
