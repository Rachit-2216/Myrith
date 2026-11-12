"use client";
import { useState } from "react";
import { m as motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, FlaskConical } from "lucide-react";
import { formatINR, hypotheticalValue } from "@/lib/demo-math";
import { Concept } from "../brand";
export function WealthLab() {
  const [years, setYears] = useState(10);
  const reduced = useReducedMotion();
  const amount = hypotheticalValue(100000, 0.08, years);
  const pts = Array.from({ length: 21 }, (_, i) => {
    const t = (i * years) / 20;
    return `${35 + i * 21},${(195 - (100000 * Math.pow(1.08, t) - 100000) / 4000).toFixed(2)}`;
  }).join(" ");
  return (
    <section id="wealth-lab" className="lab-section section-wrap">
      <div>
        <p className="eyebrow">06 / WEALTH LAB</p>
        <h2>
          Make room
          <br />
          for <em>what if.</em>
        </h2>
        <p>
          Explore possibilities. Keep your actual finances separate. The planned
          Wealth Lab is the only home for hypothetical future wealth.
        </p>
        <a href="/features#wealth-lab" className="text-link">
          Explore the lab concept <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="lab-visual">
        <div className="panel-heading">
          <span className="eyebrow">
            <FlaskConical size={15} />
            HYPOTHETICAL COMPOUND GROWTH
          </span>
          <span className="date-pill">NOT A FORECAST</span>
        </div>
        <div className="lab-value">
          <span>Illustrative ending value</span>
          <strong>{formatINR(amount)}</strong>
          <small>
            ₹1,00,000 principal · assumed 8% annually · no contributions
          </small>
        </div>
        <svg
          viewBox="0 0 500 235"
          role="img"
          aria-label={`Hypothetical ${years}-year scenario at assumed 8 percent; starting 1 lakh rupees, ending ${amount} rupees. Not a forecast.`}
        >
          {[40, 115, 195].map((y, i) => (
            <g key={y}>
              <line
                x1="30"
                x2="465"
                y1={y}
                y2={y}
                stroke="#33463b"
                strokeDasharray="3 5"
              />
              <text x="4" y={y - 5} fill="#9cb0a1" fontSize="9">
                {["₹7L", "₹4L", "₹1L"][i]}
              </text>
            </g>
          ))}
          <motion.polyline
            points={pts}
            fill="none"
            stroke="#abc4b3"
            strokeWidth="2.5"
            initial={reduced ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
          />
          <text x="35" y="225" fill="#a7b9ad" fontSize="11">
            Year 0
          </text>
          <text x="420" y="225" fill="#a7b9ad" fontSize="11">
            Year {years}
          </text>
        </svg>
        <label className="lab-slider">
          <span>
            Duration <strong>{years} years</strong>
          </span>
          <input
            type="range"
            min="5"
            max="20"
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
            aria-label="Hypothetical duration in years"
          />
        </label>
        <Concept>Assumptions only · fees, taxes and inflation excluded</Concept>
      </div>
    </section>
  );
}
