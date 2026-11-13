"use client";
import { m as motion } from "motion/react";
import { GitBranch } from "lucide-react";
import { allocation, formatINR } from "@/lib/demo-math";

export function AllocationOrbit({ asset }: { asset: number }) {
  const selected = allocation[asset];
  return (
    <div className="portfolio-observatory">
      <div className="observatory-heading">
        <span className="eyebrow">THE SHAPE OF YOUR PORTFOLIO</span>
        <span className="micro">31 OCT 2026</span>
      </div>
      <div className="allocation-orbit" aria-hidden="true">
        <svg viewBox="0 0 360 360">
          <circle
            cx="180"
            cy="180"
            r="153"
            fill="none"
            stroke="currentColor"
            opacity=".16"
          />
          {Array.from({ length: 48 }, (_, i) => {
            const angle = (i * Math.PI) / 24;
            return (
              <line
                key={i}
                x1={Number((180 + Math.cos(angle) * 146).toFixed(3))}
                y1={Number((180 + Math.sin(angle) * 146).toFixed(3))}
                x2={Number(
                  (180 + Math.cos(angle) * (i % 4 ? 149 : 155)).toFixed(3),
                )}
                y2={Number(
                  (180 + Math.sin(angle) * (i % 4 ? 149 : 155)).toFixed(3),
                )}
                stroke="currentColor"
                opacity={i % 4 ? 0.25 : 0.7}
              />
            );
          })}
          <circle
            cx="180"
            cy="180"
            r="105"
            fill="none"
            stroke="#394348"
            strokeWidth="24"
          />
          {allocation.map((item, i) => {
            const start = allocation
              .slice(0, i)
              .reduce((total, entry) => total + entry.percent, 0);
            return (
              <motion.circle
                key={item.name}
                cx="180"
                cy="180"
                r="105"
                pathLength="100"
                fill="none"
                stroke={item.color}
                strokeDasharray={`${item.percent - 1.2} ${100 - item.percent + 1.2}`}
                strokeDashoffset={-start}
                transform="rotate(-90 180 180)"
                initial={false}
                animate={{
                  strokeWidth: asset === i ? 34 : 22,
                  opacity: asset === i ? 1 : 0.38,
                }}
                transition={{ duration: 0.45 }}
              />
            );
          })}
          <circle
            cx="180"
            cy="180"
            r="75"
            fill="none"
            stroke="currentColor"
            opacity=".12"
          />
        </svg>
        <div className="orbit-readout" key={selected.name}>
          <span>
            {selected.name} <i /> {selected.percent}%
          </span>
          <strong>{formatINR(selected.value)}</strong>
          <small>Recorded holding value</small>
        </div>
        <span className="orbit-axis orbit-axis-top">ALLOCATION</span>
        <span className="orbit-axis orbit-axis-bottom">
          OWNED. DATED. TRACEABLE.
        </span>
      </div>
      <p className="observatory-note">
        <GitBranch size={14} /> Select a holding to follow its share of the
        whole.
      </p>
    </div>
  );
}
