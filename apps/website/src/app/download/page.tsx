import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { platforms, release, site } from "@/content/product";
import { canDownload } from "@/lib/demo-math";
export const metadata: Metadata = {
  title: "Desktop release status",
  description:
    "MYRITH desktop is in development. Windows x64 is the first planned release. No verified desktop installer is available yet.",
  alternates: { canonical: "/download" },
};
export default function Download() {
  const downloadable = canDownload(release);
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">THE NEXT CHAPTER / ON YOUR COMPUTER</p>
        <h1>
          Good things
          <br />
          <em>take a foundation.</em>
        </h1>
        <p className="lead">
          A thoughtful financial application needs more than a download button.
          We’re building the product behind it.
        </p>
      </section>
      <section className="section-wrap">
        <div className="download-panel">
          <div className="release-status">
            <span className="status-dot" />
            {downloadable
              ? `VERIFIED RELEASE ${release.version}`
              : "DESKTOP APPLICATION / IN DEVELOPMENT"}
          </div>
          <h2>
            {downloadable ? (
              "A verified release. Ready for your computer."
            ) : (
              <>
                The vision is here.
                <br />
                <em>The installer isn’t. Yet.</em>
              </>
            )}
          </h2>
          <p>
            {downloadable
              ? "Review the release notes, platform compatibility and integrity information before installing."
              : "There is no verified desktop installer available yet. These pages present the product direction and synthetic interface concepts, not a released finance application."}
          </p>
          <div className="platform-list">
            {platforms.map((p) => (
              <div key={p.name}>
                <h3>{p.name}</h3>
                <p>{p.architecture}</p>
                <span>{p.status}</span>
              </div>
            ))}
          </div>
          <div className="download-actions">
            {downloadable ? (
              release.assets.map((a) => (
                <a className="button" key={a.url} href={a.url}>
                  Verified release asset
                  <ArrowUpRight size={15} />
                </a>
              ))
            ) : (
              <Link className="button" href="/changelog">
                Follow development <ArrowRight size={15} />
              </Link>
            )}
            <a
              href={site.repository}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              GitHub repository · currently private <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
        <div className="integrity-notes">
          <article>
            <p className="eyebrow">WHEN THE FIRST RELEASE ARRIVES</p>
            <h3>A clear path from site to desktop.</h3>
            <p>
              Verified GitHub Release assets will include the actual version,
              operating-system and architecture support, release notes and
              installation instructions. Signing and integrity information will
              accompany tested builds. A development environment won’t be
              needed.
            </p>
          </article>
          <article>
            <p className="eyebrow">BEFORE THEN</p>
            <h3>Explore the thinking behind it.</h3>
            <p>
              Read how source-aware records, monthly Spending imports, explicit
              permissions and separate hypothetical scenarios shape MYRITH. No
              financial account, upload or AI credential is needed to explore
              this website.
            </p>
            <Link className="text-link" href="/docs">
              Read the documentation <ArrowRight size={14} />
            </Link>
          </article>
        </div>
      </section>
    </>
  );
}
