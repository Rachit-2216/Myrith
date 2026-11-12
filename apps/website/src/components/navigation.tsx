"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { AnimatePresence, m as motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Mark } from "./brand";
import { site } from "@/content/product";

export function Navigation() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const links = [
    ["Product", "/#product"],
    ["Features", "/features"],
    ["Tywin", "/#tywin"],
    ["Privacy", "/privacy"],
  ];
  return (
    <header
      className="site-header"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
    >
      <div className="nav-wrap">
        <Link href="/" className="brand" aria-label="MYRITH home">
          <Mark />
          <span>MYRITH</span>
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map(([label, href]) => (
            <Link
              key={label}
              href={href}
              aria-current={path === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="nav-actions">
          <a
            href={site.repository}
            target="_blank"
            rel="noreferrer"
            className="repo-link"
            aria-label="GitHub repository (currently private, opens in new tab)"
          >
            GitHub <ArrowUpRight size={14} />
          </a>
          <Link className="button button-small" href="/download">
            Release status <ArrowUpRight size={14} />
          </Link>
          <button
            className="menu-toggle icon-button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            ref={trigger}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            id="mobile-menu"
            className="mobile-nav"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
            }}
          >
            {[
              ...links,
              ["Documentation", "/docs"],
              ["Changelog", "/changelog"],
            ].map(([label, href]) => (
              <Link key={label} href={href} onClick={() => setOpen(false)}>
                {label}
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
