"use client";
import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  m as motion,
  useMotionValue,
  useSpring,
  useReducedMotion,
} from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CreditCard,
  Layers3,
  Plane,
  Sparkles,
  X,
} from "lucide-react";
import {
  rewardCards,
  cardRedemption,
  convertedPoints,
  issuerForm,
} from "@/lib/reward-programs";
import { formatINR } from "@/lib/demo-math";

export function CardWallet({ compact = false }: { compact?: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [routeMode, setRouteMode] = useState("travel");
  const [routeIndex, setRouteIndex] = useState(0);
  const [points, setPoints] = useState(3000);
  const id = useId();
  const closeButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!selected && returnFocus.current) {
      triggers.current[returnFocus.current]?.focus({ preventScroll: true });
      returnFocus.current = null;
    }
  }, [selected]);
  const reduced = useReducedMotion();
  const triggers = useRef<Record<string, HTMLButtonElement | null>>({});
  const pointerX = useMotionValue(0),
    pointerY = useMotionValue(0);
  const rotateX = useSpring(pointerX, { stiffness: 160, damping: 24 }),
    rotateY = useSpring(pointerY, { stiffness: 160, damping: 24 });
  const card = rewardCards.find((c) => c.id === selected) ?? rewardCards[0];
  const route = card.routes[routeIndex] ?? card.routes[0];
  const result = card.travel ? cardRedemption(card, points, 500000) : null;
  const open = (cardId: string) => {
    const next = rewardCards.find((c) => c.id === cardId)!;
    setSelected(cardId);
    setRouteMode(next.travel ? "travel" : "transfers");
    setRouteIndex(0);
    setPoints(3000);
    if (window.matchMedia("(max-width:760px)").matches)
      requestAnimationFrame(() =>
        closeButton.current?.focus({ preventScroll: true }),
      );
  };
  const close = () => {
    returnFocus.current = selected;
    setSelected(null);
  };
  return (
    <div
      className={`card-wallet ${compact ? "compact-wallet" : ""} ${selected ? "wallet-open" : "wallet-closed"}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && selected) {
          e.stopPropagation();
          close();
        }
      }}
    >
      <div
        className="wallet-stage"
        onPointerMove={(e) => {
          if (reduced || e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          pointerX.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
          pointerY.set(((e.clientX - r.left) / r.width - 0.5) * 10);
        }}
        onPointerLeave={() => {
          pointerX.set(0);
          pointerY.set(0);
        }}
      >
        <div className="wallet-stage-label">
          <Layers3 size={14} />
          <span>YOUR CARD WALLET</span>
          <span>03</span>
        </div>
        <motion.div className="wallet-deck" style={{ rotateX, rotateY }}>
          {rewardCards.map((item, i) => {
            const isFront = selected ? selected === item.id : i === 0;
            const rank = isFront ? 0 : i + 1;
            return (
              <motion.div
                key={item.id}
                aria-hidden="true"
                initial={false}
                className={`wallet-card wallet-card-${item.tone} ${isFront ? "front-card" : "back-card"}`}
                onClick={() => open(item.id)}
                animate={{
                  x: selected ? (isFront ? -10 : rank * 13) : (i - 1) * 32,
                  y: selected ? (isFront ? -10 : rank * 20) : i * 28,
                  rotate: selected ? (isFront ? -3 : rank * 5) : (i - 1) * -7,
                  scale: isFront ? 1 : 0.96,
                }}
                whileHover={{ y: -24, rotate: isFront ? -5 : 2 }}
                whileFocus={{ y: -24 }}
                transition={{ type: "spring", stiffness: 220, damping: 25 }}
                style={{ zIndex: isFront ? 5 : 3 - i }}
              >
                {item.id === "infinia" ? (
                  <Image
                    className="wallet-card-image"
                    src="/media/infinia-metal.png"
                    alt=""
                    width={1536}
                    height={1024}
                    sizes="(max-width:760px) 300px, 430px"
                  />
                ) : (
                  <div className="wallet-record-face">
                    <svg
                      className="wallet-engraving"
                      viewBox="0 0 320 180"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {item.id === "atlas" ? (
                        <>
                          {Array.from({ length: 8 }, (_, n) => (
                            <path
                              key={n}
                              d={`M${-60 + n * 18},200 Q${130 + n * 7},${-20 + n * 9} 360,${20 + n * 17}`}
                            />
                          ))}
                          <circle cx="258" cy="40" r="60" />
                          <path d="M258 -20V100M198 40H318" />
                        </>
                      ) : (
                        <>
                          {Array.from({ length: 9 }, (_, n) => (
                            <ellipse
                              key={n}
                              cx="245"
                              cy="83"
                              rx={35 + n * 12}
                              ry={55 + n * 11}
                              transform={`rotate(${n * 8} 245 83)`}
                            />
                          ))}
                          <circle cx="245" cy="83" r="37" />
                        </>
                      )}
                    </svg>
                    <span className="wallet-chip" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    <div className="wallet-issuer">
                      <CreditCard size={20} />
                      <span>{item.issuer}</span>
                      <ArrowUpRight size={16} />
                    </div>
                    <span className="wallet-record-name">{item.name}</span>
                    <div className="wallet-record-bottom">
                      <span>{item.currency}</span>
                      <span>MYRITH WALLET</span>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </motion.div>
        <div className="wallet-card-picker" aria-label="Select a card">
          {rewardCards.map((item) => (
            <button
              key={item.id}
              ref={(el) => {
                triggers.current[item.id] = el;
              }}
              aria-expanded={selected === item.id}
              aria-controls={`${id}-detail`}
              aria-pressed={selected === item.id}
              onClick={() => open(item.id)}
            >
              <span className={`wallet-picker-dot ${item.tone}`} />
              {item.id === "infinia"
                ? "INFINIA"
                : item.id === "atlas"
                  ? "Axis ATLAS"
                  : "Amex"}
              <ChevronRight size={12} />
            </button>
          ))}
        </div>
        <p className="wallet-hint">
          <span className="wallet-hint-line" /> Select a card. Open up the
          possibilities.
        </p>
      </div>
      <div id={`${id}-detail`} className="wallet-detail-slot">
        {!selected ? (
          <div className="wallet-invitation">
            <span className="eyebrow">
              <CreditCard size={14} /> CARDS, WITH CONTEXT
            </span>
            <h3>
              One wallet.
              <br />
              <span>Different worlds of value.</span>
            </h3>
            <p>
              HDFC Reward Points. Axis EDGE Miles. Amex Membership Rewards. Keep
              their currencies and possibilities distinct.
            </p>
            <button className="button" onClick={() => open("infinia")}>
              Open INFINIA Metal <ArrowUpRight size={15} />
            </button>
            <div className="wallet-issuer-list">
              <span>HDFC Bank</span>
              <span>Axis Bank</span>
              <span>American Express</span>
            </div>
          </div>
        ) : (
          <motion.section
            key={selected}
            className="wallet-detail redemption-panel"
            aria-label={`${card.issuer} ${card.name} reward details`}
            initial={{ x: 20 }}
            animate={{ x: 0 }}
            transition={{ duration: 0.35 }}
          >
            <div className="wallet-detail-heading">
              <div>
                <span className="micro">{card.issuer}</span>
                <h3>{card.name}</h3>
              </div>
              <button
                className="icon-button"
                ref={closeButton}
                aria-label="Close card details"
                onClick={close}
              >
                <X size={16} />
              </button>
            </div>
            <div className="wallet-balance">
              <span>{card.currency}</span>
              <strong>{card.balance.toLocaleString("en-IN")}</strong>
              <small>Wallet balance</small>
            </div>
            {card.travel && (
              <div
                className="wallet-route-tabs"
                aria-label="Reward comparison type"
              >
                <button
                  aria-pressed={routeMode === "travel"}
                  onClick={() => setRouteMode("travel")}
                >
                  <Plane size={13} /> Travel & cashback
                </button>
                <button
                  aria-pressed={routeMode === "transfers"}
                  onClick={() => setRouteMode("transfers")}
                >
                  <ArrowRight size={13} /> Transfer partners
                </button>
              </div>
            )}
            <div className="points-control">
              <label htmlFor={`${id}-points`}>
                Units to compare{" "}
                <strong>{points.toLocaleString("en-IN")}</strong>
              </label>
              <input
                id={`${id}-points`}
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
            {routeMode === "travel" && result ? (
              <div className="wallet-travel">
                <div className="conversion-route">
                  <span>Reward Points</span>
                  <ArrowRight size={19} />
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
                  <div>
                    <span>₹5,000 booking · fare to pay</span>
                    <strong>{formatINR(result.payablePaise / 100)}</strong>
                  </div>
                  {result.remainingPoints > 0 && (
                    <p className="jade">
                      {result.remainingPoints.toLocaleString("en-IN")} points
                      remain unused in this comparison.
                    </p>
                  )}
                </div>
                <p className="fine-print">
                  Points cover up to 70% of an eligible booking. Fees and issuer
                  conditions apply.{" "}
                  <a href={card.terms} target="_blank" rel="noreferrer">
                    Issuer terms
                  </a>{" "}
                  ·{" "}
                  <a href={issuerForm} target="_blank" rel="noreferrer">
                    Cashback minimum
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="transfer-panel">
                <div
                  className="transfer-partners"
                  aria-label="Transfer partner"
                >
                  {card.routes.map((r, i) => (
                    <button
                      key={r.name}
                      aria-pressed={routeIndex === i}
                      onClick={() => setRouteIndex(i)}
                    >
                      {r.name}
                      {routeIndex === i && <Check size={12} />}
                    </button>
                  ))}
                </div>
                <div className="transfer-equation" aria-live="polite">
                  <div>
                    <strong>{points.toLocaleString("en-IN")}</strong>
                    <span>{card.currency}</span>
                  </div>
                  <div className="transfer-bridge" aria-hidden="true">
                    <ArrowRight size={25} />
                    {[0, 1, 2].map((n) => (
                      <motion.i
                        key={`${selected}-${points}-${routeIndex}-${n}`}
                        initial={{ x: -25, opacity: 0 }}
                        animate={{ x: 25, opacity: [0, 1, 0] }}
                        transition={{ duration: 0.75, delay: n * 0.1 }}
                      />
                    ))}
                  </div>
                  <div>
                    <strong>
                      {convertedPoints(
                        points,
                        route.numerator,
                        route.denominator,
                      ).toLocaleString("en-IN")}
                    </strong>
                    <span>{route.unit}</span>
                  </div>
                </div>
                <div className="transfer-ratio">
                  <Sparkles size={13} />
                  {route.denominator}{" "}
                  {card.id === "atlas"
                    ? "EDGE Mile"
                    : card.id === "amex"
                      ? "MR point"
                      : "RP"}
                  {route.denominator > 1 ? "s" : ""} → {route.numerator}{" "}
                  {route.unit}
                </div>
                <p className="fine-print">
                  {route.note}{" "}
                  <a href={route.source} target="_blank" rel="noreferrer">
                    Source rule <ArrowUpRight size={10} />
                  </a>
                </p>
              </div>
            )}
          </motion.section>
        )}
      </div>
    </div>
  );
}
