import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { features } from "@/content/product";
import { Closing } from "@/components/experience";
export const metadata: Metadata = {
  title: "The whole product",
  description:
    "Explore the MYRITH personal finance workspace, from banking and investments to rewards, trips, Wealth Lab and Tywin.",
  alternates: { canonical: "/features" },
};
export default function Features() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">THE MYRITH WORKSPACE</p>
        <h1>
          Each part has a home.
          <br />
          <span>The connections matter.</span>
        </h1>
        <p className="lead">
          A financial life is more than a single balance. Move from the whole
          picture to the details that give it meaning.
        </p>
        <div className="actions">
          <Link className="button" href="/#workspace">
            Explore the workspace <ArrowRight size={15} />
          </Link>
        </div>
      </section>
      <section
        className="feature-catalog page-content section-wrap"
        aria-label="Product modules"
      >
        {features.map((f) => (
          <article id={f.id} key={f.id}>
            <p className="eyebrow">{f.eyebrow.toUpperCase()}</p>
            <h2>{f.name}</h2>
            <p>{f.description}</p>
            <Link
              className="text-link"
              href={
                ["home", "banking"].includes(f.id)
                  ? "/#workspace"
                  : [
                        "research",
                        "household",
                        "reports",
                        "connections",
                      ].includes(f.id)
                    ? "/docs"
                    : `/#${f.id}`
              }
            >
              Explore {f.eyebrow}
              <ArrowRight size={14} />
            </Link>
          </article>
        ))}
      </section>
      <Closing />
    </>
  );
}
