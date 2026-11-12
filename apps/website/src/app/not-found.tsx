import Link from "next/link";
export default function NotFound() {
  return (
    <section className="not-found section-wrap">
      <p className="eyebrow">404 / OUTSIDE THE ATLAS</p>
      <h1>
        A different
        <br />
        <em>point of view.</em>
      </h1>
      <p>This page isn’t part of MYRITH’s map.</p>
      <Link className="button" href="/">
        Back to MYRITH →
      </Link>
    </section>
  );
}
