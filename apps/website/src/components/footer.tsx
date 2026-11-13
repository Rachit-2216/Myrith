import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Mark } from "./brand";
import { site } from "@/content/product";
export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <Link href="/" className="brand">
          <Mark />
          <span>MYRITH</span>
        </Link>
        <p>Wisdom in every number.</p>
        <a href="#top" className="text-link">
          Back to top ↑
        </a>
      </div>
      <div className="footer-links">
        <span>Personal finance, with perspective.</span>
        <nav aria-label="Footer navigation">
          <Link href="/features">Product</Link>
          <Link href="/download">Desktop experience</Link>
          <Link href="/docs">User guide</Link>
          <Link href="/changelog">Updates</Link>
          <Link href="/privacy">Privacy</Link>
          <a
            href={site.repository}
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub repository (currently private, opens in a new tab)"
          >
            GitHub <ArrowUpRight size={13} />
          </a>
        </nav>
      </div>
      <p className="footer-notice">
        MYRITH is under development and is not fully available yet. Interface
        visuals and example data illustrate the intended product experience.{" "}
        <a href={site.repository} target="_blank" rel="noreferrer">
          Check GitHub
        </a>{" "}
        for updates and releases.
      </p>
      <div className="footer-bottom">
        <span>© 2026 MYRITH · MEER-ith</span>
        <span>Independent project. No bank or broker endorsement.</span>
      </div>
    </footer>
  );
}
