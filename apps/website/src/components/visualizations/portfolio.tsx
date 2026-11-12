"use client";
import { useState } from "react";
import { m as motion, useReducedMotion } from "motion/react";
import { allocation, formatINR, history } from "@/lib/demo-math";
import { Concept } from "../brand";
export function Portfolio({ compact = false }: { compact?: boolean }) {
  const [active, setActive] = useState(-1),
    [month, setMonth] = useState(5);
  const reduced = useReducedMotion();
  const points = history
    .map(
      (p, i) =>
        `${35 + i * 85},${(185 - (p.value - 1400000) / 2000).toFixed(2)}`,
    )
    .join(" ");
  return (
    <div className={`portfolio-visual ${compact ? "compact" : ""}`}>
      <div className="panel-heading">
        <div>
          <span className="eyebrow">PORTFOLIO / ILLUSTRATIVE HISTORY</span>
          <h3>{formatINR(history[month].value)}</h3>
        </div>
        <span className="date-pill">{history[month].month} 2026</span>
      </div>
      <div className="portfolio-chart">
        <svg
          viewBox="0 0 500 225"
          role="img"
          aria-label="Synthetic portfolio value: May 14.2 lakh, June 14.8, July 14.6, August 15.3, September 15.8 and October 16.4 lakh rupees."
        >
          <defs>
            <linearGradient
              id={compact ? "chart-fill-compact" : "chart-fill"}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop stopColor="#d8ba7e" stopOpacity=".18" />
              <stop offset="1" stopColor="#d8ba7e" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[35, 110, 185].map((y, i) => (
            <g key={y}>
              <line
                x1="30"
                y1={y}
                x2="470"
                y2={y}
                stroke="#2c3933"
                strokeDasharray="3 5"
              />
              <text x="3" y={y - 7} fill="#a4b6aa" fontSize="9">
                {["17L", "15.5L", "14L"][i]}
              </text>
            </g>
          ))}
          <polygon
            points={`35,206 ${points} 460,206`}
            fill={`url(#${compact ? "chart-fill-compact" : "chart-fill"})`}
          />
          <motion.polyline
            points={points}
            fill="none"
            stroke="#d8ba7e"
            strokeWidth="2.5"
            initial={reduced ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1 }}
          />
          {history.map((p, i) => (
            <g key={p.month}>
              <circle
                cx={35 + i * 85}
                cy={185 - (p.value - 1400000) / 2000}
                r={month === i ? 5 : 3}
                fill={month === i ? "#f4e0b5" : "#7f795e"}
              />
              <text
                x={35 + i * 85}
                y="224"
                textAnchor="middle"
                fill="#a4b6aa"
                fontSize="10"
              >
                {p.month}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div
        className="chart-months"
        aria-label="Inspect synthetic historical month"
      >
        {history.map((p, i) => (
          <button
            key={p.month}
            aria-pressed={i === month}
            onMouseEnter={() => setMonth(i)}
            onFocus={() => setMonth(i)}
            onClick={() => setMonth(i)}
          >
            {p.month}
            <span className="sr-only"> {formatINR(p.value)}</span>
          </button>
        ))}
      </div>
      {!compact && (
        <div className="allocation-block">
          <div
            className="allocation-ring"
            role="img"
            aria-label="Equity 45 percent, debt 25 percent, cash 20 percent, gold 10 percent"
          >
            <div>
              <small>
                {active < 0
                  ? "ALLOCATION"
                  : allocation[active].name.toUpperCase()}
              </small>
              <strong>
                {active < 0 ? "100" : allocation[active].percent}
                <span>%</span>
              </strong>
            </div>
          </div>
          <div className="allocation-legend">
            {allocation.map((a, i) => (
              <button
                key={a.name}
                aria-pressed={active === i}
                onClick={() => setActive(active === i ? -1 : i)}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
              >
                <i style={{ background: a.color }} />
                <span>{a.name}</span>
                <strong>{a.percent}%</strong>
                <small>{formatINR(a.value)}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {!compact && (
        <Concept>
          Interactive concept · synthetic portfolio, not live performance
        </Concept>
      )}
    </div>
  );
}
