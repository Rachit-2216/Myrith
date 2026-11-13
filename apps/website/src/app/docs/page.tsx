import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Closing } from "@/components/experience";
export const metadata: Metadata = {
  title: "A guide to your workspace",
  description:
    "Understand MYRITH accounts, statements, holdings, rewards, saved plans, permissions and scenarios.",
  alternates: { canonical: "/docs" },
};
const guides = [
  [
    "START WITH CONTEXT",
    "A number is more useful with its source.",
    "Home brings assets and liabilities together. Open the source inspector to see the balances behind net worth. Banking keeps ownership and confirmation dates beside accounts and deposits.",
    "workspace",
  ],
  [
    "UNDERSTAND THE MONTH",
    "Review statements inside Spending.",
    "Bring monthly bank and card statements together. Treat card repayments as settlements, own-account transfers as transfers, and repeated source entries as reconciliation candidates. Explore categories after reviewing the records.",
    "spending",
  ],
  [
    "KNOW YOUR POSITION",
    "Separate holdings from possibilities.",
    "Investments holds your recorded assets, allocation and historical values. Wealth Lab holds hypothetical future scenarios. Changing a scenario assumption should never rewrite your actual financial record.",
    "investments",
  ],
  [
    "FIND THE RIGHT VALUE",
    "Points have a currency and conditions.",
    "Compare rewards using the card issuer, programme, route and dated rule. Travel redemption value can differ from cashback. Booking caps and fees matter as much as the headline rate.",
    "rewards",
  ],
  [
    "SAVE THE PLAN",
    "Link a booking to an existing payment.",
    "Trips keeps budgets, bookings and commitments together. A paid flight is different from an unpaid hotel reservation. A booking link associates evidence without creating a second payment.",
    "trips",
  ],
  [
    "ASK WITH CONTROL",
    "Follow Tywin’s evidence.",
    "Choose a question, inspect the source records, then review any proposed change. Approval links the specified records; rejection leaves them unchanged. Intelligence is optional and provider choice remains yours.",
    "tywin",
  ],
  [
    "SHARE WITH INTENT",
    "Ownership comes before visibility.",
    "Household views distinguish individual and joint records. Set explicit visibility for each person. Reports inherit record dates and source coverage, so a shared summary can still be retraced.",
    "privacy",
  ],
  [
    "KEEP YOUR BOUNDARIES",
    "A clear purpose for every connection.",
    "Settings brings storage, backup, recovery, authorized connections and optional AI providers together. Research keeps citations beside watchlists, filings and personal notes. Decide which services receive which context.",
    "privacy",
  ],
];
export default function Guide() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">YOUR WORKSPACE / USER GUIDE</p>
        <h1>
          Start with the picture.
          <br />
          <span>Follow the connections.</span>
        </h1>
        <p className="lead">
          A guide to the ideas that keep your financial workspace clear,
          consistent and under your control.
        </p>
      </section>
      <section className="guide-grid page-content section-wrap">
        {guides.map(([label, title, body, id]) => (
          <article className="guide-card" key={title}>
            <p className="eyebrow">{label}</p>
            <h2>{title}</h2>
            <p>{body}</p>
            <Link href={`/#${id}`} className="text-link">
              Explore the experience <ArrowRight size={14} />
            </Link>
          </article>
        ))}
      </section>
      <Closing />
    </>
  );
}
