import type { Metadata } from "next";
import { Closing } from "@/components/experience";
export const metadata: Metadata = {
  title: "Privacy and ownership",
  description:
    "Understand the MYRITH privacy approach, optional external processing and how this website handles interactions.",
  alternates: { canonical: "/privacy" },
};
export default function Privacy() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">PRIVACY & OWNERSHIP</p>
        <h1>
          Your records.
          <br />
          <span>Your boundaries.</span>
        </h1>
        <p className="lead">
          Personal finance deserves clear ownership and deliberate permissions.
          Here is how that principle shapes the experience.
        </p>
      </section>
      <div className="prose page-content section-wrap">
        <section>
          <h2>A local home for financial records.</h2>
          <p>
            The product’s storage model centers on a local financial vault,
            explicit backups and user-controlled recovery. Local ownership does
            not imply that every optional service works offline.
          </p>
        </section>
        <section>
          <h2>External services have a scope.</h2>
          <p>
            Authorized account connections and cloud AI require external
            processing. Provider access, data scope and the purpose of a request
            should be visible before use. Local models offer a different
            processing route where supported.
          </p>
        </section>
        <section>
          <h2>Intelligence is a choice.</h2>
          <p>
            Tywin is optional. Review the records behind an answer and approve
            proposed record changes before they take effect. Approval of one
            proposal is not blanket permission for unrelated actions.
          </p>
        </section>
        <section>
          <h2>What this website handles.</h2>
          <p>
            The interactive controls on this site run in your browser. They do
            not upload financial files, connect bank accounts, create accounts,
            initiate payments or call an AI model. Interactive selections reset
            when you reload.
          </p>
          <p>
            The site has no analytics or advertising scripts installed. Hosting
            providers process ordinary request information, including network
            addresses and access logs, to serve and protect the website. Fonts
            and media are served through the site. Following an external link
            takes you to that service’s privacy terms.
          </p>
        </section>
        <section>
          <h2>Understand the limits.</h2>
          <p>
            This page explains the product approach and the website’s behavior.
            It makes no certification, bank partnership or absolute security
            guarantee. Financial calculations and card comparisons require their
            stated assumptions and issuer conditions.
          </p>
        </section>
      </div>
      <Closing />
    </>
  );
}
