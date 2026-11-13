import Link from "next/link";
import { ArrowRight } from "lucide-react";
export default function NotFound() {
  return (
    <section className="not-found section-wrap">
      <span className="eyebrow">PAGE NOT FOUND</span>
      <h1>
        Let’s get you back
        <br />
        to the whole picture.
      </h1>
      <p>This page doesn’t have a place in the workspace.</p>
      <Link className="button" href="/">
        Back to MYRITH <ArrowRight size={15} />
      </Link>
    </section>
  );
}
