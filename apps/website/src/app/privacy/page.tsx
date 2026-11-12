import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = {
  title: "Privacy by design",
  description:
    "The MYRITH website collects no financial uploads or AI prompts. Learn the intended local-first desktop privacy and optional external processing boundaries.",
  alternates: { canonical: "/privacy" },
};
export default function Privacy() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">PRIVACY / CLEAR BOUNDARIES</p>
        <h1>
          Local is a location.
          <br />
          <em>Control is a design choice.</em>
        </h1>
        <p className="lead">
          We want you to know where information lives, where it goes, and what
          is still being built.
        </p>
      </section>
      <div className="prose-layout section-wrap">
        <nav className="docs-toc" aria-label="Privacy sections">
          <a href="#website">This website</a>
          <a href="#desktop">Planned desktop</a>
          <a href="#external">External processing</a>
          <a href="#limits">Honest limitations</a>
        </nav>
        <div className="prose">
          <section id="website">
            <h2>On this website.</h2>
            <p>
              The interactive previews run locally with fixed synthetic
              examples. There is no financial upload, account-connection flow,
              live AI chat, advertising tracker, analytics SDK or MYRITH account
              form. Inputs such as the fictional points preset or hypothetical
              duration are temporary browser state; they are not sent to a
              financial or model API.
            </p>
            <p>
              Vercel hosts the site and may process ordinary technical request
              information such as IP address and user-agent for delivery and
              infrastructure security. This is different from a promise that
              visiting any website creates no server logs. External links such
              as GitHub have their own policies.
            </p>
            <p>
              No browser-local financial profile, cookies or demo-input
              persistence is implemented. The repository is currently private;
              access is controlled by GitHub.
            </p>
          </section>
          <section id="desktop">
            <h2>In the planned desktop application.</h2>
            <p>
              Personal financial records are designed to live in a protected
              local vault. Demo and Personal workspaces will be separate.
              Explicit ownership and visibility grants will control household
              access; membership alone must not expose another adult’s private
              account.
            </p>
            <p>
              Credential handles remain in trusted native services. The UI and
              AI model won’t receive arbitrary database, filesystem or
              credential access. Encrypted backups, recovery and migration
              safety must pass implementation tests before Personal Mode is
              available.
            </p>
          </section>
          <section id="external">
            <h2>When you choose an external capability.</h2>
            <p>
              Authorized financial connectors retrieve selected account
              evidence. Optional cloud models process context that you
              authorize. The destination, scope and data fields must be
              disclosed. Neither connection is required to explore this site.
            </p>
            <p>
              A compatible local model can avoid cloud inference, but external
              research or broker tools still involve their respective services.
              Provider terms, retention and permissions differ; no blanket
              “everything stays offline” claim is made.
            </p>
          </section>
          <section id="limits">
            <h2>What design intent cannot promise.</h2>
            <p>
              No security audit, cryptographic certification, bank endorsement
              or regulatory approval is claimed. The desktop implementation is
              still ahead. Device compromise, lost keys, exported plaintext and
              external provider retention have limits that software branding
              cannot erase.
            </p>
            <p>
              MYRITH is not presented as an authorized investment adviser,
              trading platform or payment service. Product and provider
              availability will be stated explicitly as capabilities become
              available.
            </p>
            <div className="docs-callout">
              This page describes current website behavior and the intended
              desktop architecture as of 12 November 2026. It must be updated
              when actual data flows or features change.
            </div>
            <p>
              Continue with the <Link href="/docs">architecture notes</Link> or{" "}
              <Link href="/changelog">development changelog</Link>.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
