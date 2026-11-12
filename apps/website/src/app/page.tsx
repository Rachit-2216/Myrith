import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Fingerprint,
  LockKeyhole,
  Monitor,
  Plane,
  ShieldCheck,
} from "lucide-react";
import { Hero } from "@/components/sections/hero";
import { Convergence } from "@/components/sections/convergence";
import { ProductPreview } from "@/components/sections/product-preview";
import { Rewards } from "@/components/sections/rewards";
import { SpendingStory } from "@/components/sections/spending";
import { Tywin } from "@/components/sections/tywin";
import { WealthLab } from "@/components/sections/wealth-lab";
import { Portfolio } from "@/components/visualizations/portfolio";
import { FAQ } from "@/components/sections/faq";
import { FinalCTA } from "@/components/sections/final-cta";
import { Concept } from "@/components/brand";
import { integrations } from "@/content/product";

export default function Page() {
  return (
    <>
      <Hero />
      <Convergence />
      <ProductPreview />
      <section id="investments" className="investment-section section-wrap">
        <div>
          <p className="eyebrow">THE LONG VIEW / INVESTMENTS</p>
          <h2>
            More than
            <br />a portfolio.
            <br />
            <em>A perspective.</em>
          </h2>
          <p>
            Designed to connect the holdings, history and sources behind your
            investments. See allocation clearly. Understand what the data
            can—and can’t—tell you.
          </p>
          <Link className="text-link" href="/features#investments">
            Inside the investment vision <ArrowUpRight size={16} />
          </Link>
          <div className="source-note">
            <span className="tiny-dot" />
            Actual and historical analysis. Hypotheticals stay in Wealth Lab.
          </div>
        </div>
        <Portfolio />
      </section>
      <Rewards />
      <SpendingStory />
      <section id="trips" className="trips-section section-wrap">
        <div className="trip-editorial">
          <p className="eyebrow">05 / TRIPS & GOALS</p>
          <h2>
            For the life
            <br />
            <em>
              between
              <br />
              the numbers.
            </em>
          </h2>
          <p>
            The Japan itinerary. The emergency reserve. A plan for next year.
            Give each one a permanent place, with budgets, bookings and payment
            status kept distinct.
          </p>
          <Link href="/features#trips" className="text-link">
            A place for your plans <ArrowUpRight size={16} />
          </Link>
        </div>
        <div className="trip-poster">
          <div className="trip-poster-top">
            <span>JAPAN / A SAVED PLAN</span>
            <Plane size={21} />
          </div>
          <div className="japan-landscape" aria-hidden="true">
            <div className="japan-sun" />
            <svg viewBox="0 0 500 220">
              <path
                d="M0 210L90 165 180 184 300 32 437 190 500 158V220H0Z"
                fill="#687e70"
              />
              <path
                d="M261 81L300 32 341 88 319 80 303 88 290 75 277 88Z"
                fill="#d8dfcb"
              />
              <path
                d="M0 210L150 181 273 216 402 175 500 202V220H0Z"
                fill="#263e33"
              />
            </svg>
            <span>遠くへ</span>
          </div>
          <div className="trip-poster-title">
            <span>THE NEXT CHAPTER</span>
            <h3>
              Somewhere
              <br />
              <em>worth going.</em>
            </h3>
          </div>
          <div className="trip-poster-stats">
            <div>
              <span>Planned budget</span>
              <strong>₹3,00,000</strong>
            </div>
            <div>
              <span>Recorded paid</span>
              <strong>₹85,000</strong>
            </div>
            <div>
              <span>Committed, unpaid</span>
              <strong>₹40,000</strong>
            </div>
          </div>
          <Concept>Trip concept · synthetic booking data</Concept>
        </div>
      </section>
      <WealthLab />
      <Tywin />
      <section id="privacy" className="privacy-section section-wrap">
        <p className="eyebrow">08 / A DIFFERENT STARTING POINT</p>
        <div className="privacy-heading">
          <h2>
            Your computer.
            <br />
            <em>Your financial world.</em>
          </h2>
          <Fingerprint size={90} strokeWidth={0.7} />
        </div>
        <div className="privacy-grid">
          <article>
            <Monitor size={24} />
            <h3>Local-first at the core.</h3>
            <p>
              The desktop application is designed around a local vault. Ordinary
              financial workflows won’t require a MYRITH cloud account.
            </p>
          </article>
          <article>
            <ShieldCheck size={24} />
            <h3>Permission is the boundary.</h3>
            <p>
              Authorized connections and optional cloud AI will process selected
              information externally. Data access must be explicit.
            </p>
          </article>
          <article>
            <LockKeyhole size={24} />
            <h3>Designed for control.</h3>
            <p>
              Protected storage, encrypted backups and recovery are engineering
              requirements. Implementation and audits are still ahead.
            </p>
          </article>
        </div>
        <Link href="/privacy" className="text-link">
          Read the privacy approach <ArrowRight size={16} />
        </Link>
      </section>
      <section className="connections-section section-wrap">
        <div>
          <p className="eyebrow">OFFICIAL ROUTES. HONEST LIMITS.</p>
          <h2>
            Connected.
            <br />
            <em>When supported.</em>
          </h2>
          <p>
            Read-only integrations are planned through authorized APIs,
            supported MCP services and independent portfolio evidence. No
            password-based bank scraping.
          </p>
        </div>
        <div className="provider-list">
          {integrations.map((p) => (
            <div key={p.name}>
              <span>{p.name}</span>
              <small>{p.status}</small>
              <ArrowUpRight size={15} />
            </div>
          ))}
          <p>
            Candidate providers, not working MYRITH integrations or
            partnerships.
          </p>
          <Link href="/docs#connections" className="text-link">
            Understand the connection boundary <ArrowRight size={14} />
          </Link>
        </div>
      </section>
      <FAQ />
      <FinalCTA />
    </>
  );
}
