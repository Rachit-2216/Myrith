import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
export const metadata: Metadata = {
  title: "Product and architecture notes",
  description:
    "Understand MYRITH’s local-first design, source-aware financial records, monthly Spending imports, optional Tywin, permissions and development status.",
  alternates: { canonical: "/docs" },
};
const chapters = [
  ["start", "Start here"],
  ["local-first", "Local-first architecture"],
  ["spending", "Monthly Spending"],
  ["sources", "Financial sources"],
  ["connections", "Connections"],
  ["tywin", "Optional Tywin"],
  ["wealth-lab", "Wealth Lab"],
  ["recovery", "Storage & recovery"],
];
export default function Docs() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">FIELD NOTES / THE THINKING BEHIND MYRITH</p>
        <h1>
          The numbers matter.
          <br />
          <em>So does the method.</em>
        </h1>
        <p className="lead">
          A practical introduction to the product and its architecture. These
          are design commitments for the future desktop application, not setup
          instructions for a released build.
        </p>
      </section>
      <div className="prose-layout section-wrap">
        <nav className="docs-toc" aria-label="Documentation chapters">
          {chapters.map(([id, name]) => (
            <a key={id} href={`#${id}`}>
              {name}
            </a>
          ))}
        </nav>
        <div className="prose">
          <section id="start">
            <p className="eyebrow">01 / START HERE</p>
            <h2>What MYRITH is.</h2>
            <p>
              MYRITH (MEER-ith) is a local-first personal finance operating
              system in development. Its purpose is to organize actual accounts,
              spending, investments, cards, rewards and plans in one installed
              desktop workspace. Windows x64 is the first planned release.
            </p>
            <div className="docs-callout">
              The website is a product presentation. All demos use synthetic
              examples; no live model, financial connection, financial upload or
              personal workspace exists on this site.
            </div>
            <p>
              The desktop application is in development. This website explains
              its planned capabilities and presents synthetic interactive
              concepts. Download availability will be announced separately.{" "}
              <Link href="/changelog">Read development progress.</Link>
            </p>
          </section>
          <section id="local-first">
            <p className="eyebrow">02 / ARCHITECTURE</p>
            <h2>One installed product. Clear boundaries.</h2>
            <p>
              The intended desktop stack is Electron, React and TypeScript with
              a local SQLite vault and reviewed encryption/key management. A
              restricted renderer communicates through validated IPC with
              trusted services. Financial domains own their records; the
              interface and Tywin use those services.
            </p>
            <div
              className="architecture-diagram"
              aria-label="Desktop interface through validated IPC to domain services and local vault"
            >
              <span>Desktop interface</span>
              <ArrowRight size={16} />
              <span>
                Validated IPC
                <br />
                Trusted domain services
              </span>
              <ArrowRight size={16} />
              <span>Local vault</span>
            </div>
            <p>
              The Vercel website is independent. It will link verified release
              assets when they exist; it is not a cloud financial backend. Core
              local workflows are designed to remain usable without Tywin or a
              MYRITH cloud account.
            </p>
          </section>
          <section id="spending">
            <p className="eyebrow">03 / MONTHLY SPENDING</p>
            <h2>A batch workflow, inside Spending.</h2>
            <ol>
              <li>
                Download bank or credit-card statements from your institution.
              </li>
              <li>
                Open the desktop Spending tab and choose Import Monthly
                Statements.
              </li>
              <li>
                Use supported PDF, CSV or XLSX formats; review extraction,
                dates, amounts and account identity.
              </li>
              <li>
                Resolve duplicate candidates, categories, card repayments and
                own-account transfers.
              </li>
              <li>Accept the reviewed batch and inspect source coverage.</li>
            </ol>
            <p>
              Routine daily purchase entry is not required. Supported statement
              layouts will be published after parser testing. Scanned PDFs and
              untested formats won’t be silently treated as supported. A card
              cycle may cover only part of a calendar month; missing days aren’t
              zero expenses.
            </p>
            <p>
              A card purchase and its later repayment are not two purchase
              expenses. An internal account transfer is not consumption.
              Spending imports cannot overwrite independent bank balances,
              investment holdings or reward balances.
            </p>
          </section>
          <section id="sources">
            <p className="eyebrow">04 / FINANCIAL CORRECTNESS</p>
            <h2>Every total needs a way back.</h2>
            <p>
              Banking owns accepted bank balance snapshots. Investments owns
              accepted portfolio positions from independent authorized evidence.
              Cards & Rewards owns card obligations, wallets and dated issuer
              rules. Trips & Goals owns plans, commitments and payment
              associations.
            </p>
            <p>
              Home and Reports derive permitted figures from those domains.
              Values carry source and observation dates, coverage and
              calculation methods. Unknown, partial, stale and conflicting data
              remain distinct. An aggregator’s copy of the same holding must not
              become a second asset.
            </p>
            <p>
              Joint ownership must not duplicate household totals. Earmarking
              existing cash for a goal doesn’t create an extra asset. Planned
              rewards calculations distinguish transfer units from assumed point
              value and actually bookable redemption.
            </p>
          </section>
          <section id="connections">
            <p className="eyebrow">05 / AUTHORIZED CONNECTIONS</p>
            <h2>Capability is earned through verification.</h2>
            <p>
              Zerodha, Groww, INDmoney and Upstox are candidate providers under
              evaluation. Official documentation has been researched; no MYRITH
              connector has been authenticated or tested. Provider names do not
              imply partnerships or working integrations.
            </p>
            <p>
              The design permits supported official APIs, authorized MCP reads
              and independent holdings statements/manual snapshots. Each route
              needs verified client eligibility, consent, exact read
              capabilities, source completeness, retention terms and expiry
              behavior. Interactive MCP access does not automatically authorize
              unattended synchronization.
            </p>
            <p>
              No password-based bank scraping, copied CLI credentials, trading,
              payments or automatic financial execution are part of the initial
              product. Banking Account Aggregator access depends on applicable
              eligibility and contractual requirements.
            </p>
          </section>
          <section id="tywin">
            <p className="eyebrow">06 / OPTIONAL INTELLIGENCE</p>
            <h2>Tywin asks the tools. You control the scope.</h2>
            <p>
              Tywin is an original financial assistant designed around approved
              tools, deterministic domain calculations, permitted context and
              source citations. It will not be the authority over financial
              records.
            </p>
            <ol>
              <li>
                Select an officially supported provider or compatible local
                model.
              </li>
              <li>
                Review where selected context is processed and grant an explicit
                scope.
              </li>
              <li>
                Ask a question; domain tools calculate from accepted records.
              </li>
              <li>Review any proposed local modification as an exact diff.</li>
              <li>
                Approve or reject; trusted services revalidate permission and
                record versions before an audited write.
              </li>
            </ol>
            <p>
              Provider access and account-based authorization remain conditional
              on official availability and eligibility. The ordinary financial
              app is designed to work without an AI subscription. Cloud AI
              involves external processing; local-first does not mean every
              optional feature is offline.
            </p>
          </section>
          <section id="wealth-lab">
            <p className="eyebrow">07 / HYPOTHETICAL SCENARIOS</p>
            <h2>Possibilities belong in Wealth Lab.</h2>
            <p>
              Compound growth, SIPs, retirement, debt and allocation scenarios
              are hypothetical. They use explicit assumptions and separate
              scenario storage. An authorized copy of actual holdings may
              provide a starting point, but results cannot write back into real
              balances, positions, net worth or trip payments.
            </p>
            <p>
              Home, Investments and ordinary reports show actual or historical
              information. The site’s isolated Wealth Lab illustration is not an
              investment forecast, return guarantee or individualized investment
              recommendation.
            </p>
          </section>
          <section id="recovery">
            <p className="eyebrow">08 / STORAGE & RECOVERY</p>
            <h2>Protection must be implemented, then tested.</h2>
            <p>
              The target design evaluates encrypted SQLite/SQLCipher, OS-backed
              credential protection, passphrase/recovery envelopes, encrypted
              documents and authenticated backups. These are engineering
              requirements, not completed security certifications.
            </p>
            <p>
              Personal Mode must wait for packaged encryption, key management
              and restore verification. Restore should validate a backup in a
              fresh location before replacing any current vault. Lost recovery
              secrets and compromised operating systems have real limitations.
            </p>
            <p>
              <Link href="/privacy">Read the privacy boundaries</Link> or{" "}
              <Link href="/download">check release availability</Link>. Don’t
              put actual financial data into this website.
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
