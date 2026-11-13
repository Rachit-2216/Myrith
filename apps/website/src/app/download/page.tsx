import type { Metadata } from "next";
import { Workspace, Closing } from "@/components/experience";
export const metadata: Metadata = {
  title: "The desktop experience",
  description:
    "A focused personal finance workspace, designed around your records, your context and your decisions.",
  alternates: { canonical: "/download" },
};
export default function Desktop() {
  return (
    <>
      <section className="inner-hero section-wrap">
        <p className="eyebrow">THE DESKTOP EXPERIENCE</p>
        <h1>
          Space to think.
          <br />
          <span>Context to decide.</span>
        </h1>
        <p className="lead">
          A focused home for your financial life. Accounts, holdings, statements
          and saved plans stay connected without competing for your attention.
        </p>
      </section>
      <section
        className="desktop-preview section-wrap"
        aria-label="Explore the desktop workspace"
      >
        <Workspace />
      </section>
      <Closing />
    </>
  );
}
