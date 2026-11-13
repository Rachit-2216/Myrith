"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { AnimatePresence, m as motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Mark } from "./brand";
export function Navigation() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  const links = [
    ["Product", "/#workspace"],
    ["Features", "/features"],
    ["Tywin", "/#tywin"],
    ["Privacy", "/privacy"],
  ];
  return (
    <header
      className="site-header"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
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
          <Link className="button" href="/#workspace">
            Explore the workspace <ArrowUpRight size={14} />
          </Link>
          <button
            ref={trigger}
            className="menu-toggle icon-button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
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
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            {[...links, ["User guide", "/docs"], ["Updates", "/changelog"]].map(
              ([label, href]) => (
                <Link key={label} href={href} onClick={() => setOpen(false)}>
                  {label}
                  <ArrowUpRight size={16} />
                </Link>
              ),
            )}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
