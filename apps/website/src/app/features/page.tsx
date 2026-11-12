import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight } from "lucide-react";
import { features } from "@/content/product";
import { FinalCTA } from "@/components/sections/final-cta";
export const metadata: Metadata = {
  title: "The product vision",
  description:
    "Explore the planned MYRITH desktop workspace: banking, monthly Spending imports, actual investments, cards and rewards, saved trips, Wealth Lab and optional Tywin.",
  alternates: { canonical: "/features" },
};
export default function Features() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">THE PRODUCT / PLANNED DESKTOP CAPABILITIES</p>
        <h1>
          One workspace.
          <br />
          <em>A wider understanding.</em>
        </h1>
        <p className="lead">
          A financial life is more than a single balance. MYRITH is being
          designed to give each part a clear home—and connect the parts that
          belong together.
        </p>
        <div className="route-intro">
          <span>All desktop modules below are planned, not released.</span>
          <a className="text-link" href="#catalog">
            Explore the modules <ArrowDown size={14} />
          </a>
        </div>
      </section>
      <section
        id="catalog"
        className="feature-catalog section-wrap"
        aria-label="Planned product modules"
      >
        {features.map((f, i) => (
          <article id={f.id} key={f.id}>
            <div className="catalog-top">
              <p className="eyebrow">
                {String(i + 1).padStart(2, "0")} / {f.eyebrow.toUpperCase()}
              </p>
              <span>{f.status}</span>
            </div>
            <h2>{f.name}</h2>
            <p>{f.description}</p>
            <Link
              href={
                [
                  "home",
                  "banking",
                  "reports",
                  "household",
                  "research",
                  "connections",
                ].includes(f.id)
                  ? "/docs"
                  : `/#${f.id === "home" ? "product" : f.id}`
              }
              className="text-link"
            >
              {[
                "home",
                "banking",
                "reports",
                "household",
                "research",
                "connections",
              ].includes(f.id)
                ? "Read the design approach"
                : "See the concept"}
              <ArrowRight size={14} />
            </Link>
          </article>
        ))}
      </section>
      <FinalCTA />
    </>
  );
}
