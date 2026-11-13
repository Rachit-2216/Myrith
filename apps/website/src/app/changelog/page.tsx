import type { Metadata } from "next";
import { Closing } from "@/components/experience";
export const metadata: Metadata = {
  title: "Updates",
  description: "The latest MYRITH website updates.",
  alternates: { canonical: "/changelog" },
};
export default function Updates() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">MYRITH / UPDATES</p>
        <h1>
          A clearer perspective.
          <br />
          <span>With every refinement.</span>
        </h1>
        <p className="lead">
          Changes to the product website and its interactive experiences.
        </p>
      </section>
      <section className="page-content section-wrap">
        <article className="update-row">
          <p className="eyebrow">13 NOVEMBER 2026 / WEBSITE</p>
          <h2>A connected financial workspace.</h2>
          <p>
            A new dark visual system, an interactive six-module workspace,
            source-aware balances, monthly statement reconciliation, an Indian
            card reward comparison, saved-trip budgeting and evidence-led Tywin
            interactions.
          </p>
        </article>
        <article className="update-row">
          <p className="eyebrow">12 NOVEMBER 2026 / WEBSITE</p>
          <h2>The first look at MYRITH.</h2>
          <p>
            The original product website and an introduction to the personal
            finance workspace.
          </p>
        </article>
      </section>
      <Closing />
    </>
  );
}
