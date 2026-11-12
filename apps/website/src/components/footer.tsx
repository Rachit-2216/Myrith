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
        <span>Designed for your financial world.</span>
        <nav aria-label="Footer navigation">
          <Link href="/features">Features</Link>
          <Link href="/docs">Documentation</Link>
          <Link href="/changelog">Changelog</Link>
          <Link href="/privacy">Privacy</Link>
          <a href={site.repository} target="_blank" rel="noreferrer">
            GitHub · private <ArrowUpRight size={13} />
          </a>
        </nav>
      </div>
      <div className="footer-bottom">
        <span>© 2026 MYRITH · MEER-ith</span>
        <span>Desktop in development. All previews use synthetic data.</span>
        <span>Independent project. No bank or broker endorsement.</span>
      </div>
    </footer>
  );
}
