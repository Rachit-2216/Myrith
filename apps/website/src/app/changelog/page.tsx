import type { Metadata } from "next";
import Link from "next/link";
import { changelog } from "@/content/product";
export const metadata: Metadata = {
  title: "Development changelog",
  description:
    "MYRITH website updates and desktop release news. No desktop application release is available yet.",
  alternates: { canonical: "/changelog" },
};
export default function Changelog() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">THE BUILD / A RECORD OF PROGRESS</p>
        <h1>
          Built with intent.
          <br />
          <em>One step at a time.</em>
        </h1>
        <p className="lead">
          A visible record of what exists, what is being presented, and what
          comes next. Website milestones are not desktop releases.
        </p>
      </section>
      <section
        className="timeline section-wrap"
        aria-label="Development history"
      >
        {changelog.map((c) => (
          <article key={c.title}>
            <time dateTime="2026-11-12">{c.date}</time>
            <div>
              <p className="eyebrow">{c.kind.toUpperCase()}</p>
              <h2>{c.title}</h2>
              <p>{c.description}</p>
              {c.kind === "Website update" && (
                <aside>
                  Concept previews only. No verified desktop installer,
                  connected provider or live Tywin agent.
                </aside>
              )}
            </div>
          </article>
        ))}
        <article>
          <span className="eyebrow">DESKTOP / IN DEVELOPMENT</span>
          <div>
            <h2>A financial workspace worth waiting for.</h2>
            <p>
              The desktop application is being developed separately from this
              website. Verified release notes, supported platforms and
              installers will appear here when they are ready.
            </p>
            <Link className="text-link" href="/docs">
              Understand the architecture →
            </Link>
          </div>
        </article>
      </section>
    </>
  );
}
