import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Mark } from "../brand";
export function FinalCTA() {
  return (
    <section className="final-cta section-wrap">
      <div className="final-cta-top">
        <span className="eyebrow">
          <span className="status-dot" />A THOUGHTFUL FOUNDATION. AN AMBITIOUS
          ROAD AHEAD.
        </span>
        <Mark />
      </div>
      <h2>
        Your financial world.
        <br />
        <em>Yours to understand.</em>
      </h2>
      <div className="final-cta-bottom">
        <p>
          Wisdom in every number.
          <br />
          <span>Desktop application in development. Windows first.</span>
        </p>
        <Link href="/download" className="button">
          Follow the release <ArrowUpRight size={17} />
        </Link>
      </div>
      <div className="final-wordmark" aria-hidden="true">
        MYRITH<span>MEER-ith / 01</span>
      </div>
    </section>
  );
}
