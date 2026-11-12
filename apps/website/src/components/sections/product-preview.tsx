"use client";
import Image from "next/image";
import { useState } from "react";
import { AnimatePresence, m as motion } from "motion/react";
import {
  ArrowUpRight,
  CircleCheck,
  Home,
  Landmark,
  ChartNoAxesCombined,
  ReceiptText,
  CreditCard,
  Plane,
  Sparkles,
  Search,
  PanelLeft,
} from "lucide-react";
import { Concept, Mark } from "../brand";
import { Portfolio } from "../visualizations/portfolio";
import { features, type Media } from "@/content/product";
const tabs = ["Home", "Spending", "Investments", "Trips"];
const nav = [
  ["Home", Home],
  ["Banking", Landmark],
  ["Spending", ReceiptText],
  ["Investments", ChartNoAxesCombined],
  ["Cards & Rewards", CreditCard],
  ["Trips & Goals", Plane],
] as const;
export function MediaPreview({
  media,
  children,
}: {
  media: Media;
  children: React.ReactNode;
}) {
  return (
    <>
      {media.type === "screenshot" && media.src ? (
        <Image
          src={media.src}
          alt={media.alt}
          width={1600}
          height={1000}
          className="authentic-screenshot"
        />
      ) : media.type === "video" && media.src ? (
        <video
          controls
          preload="none"
          poster={media.poster}
          aria-label={media.alt}
        >
          <source src={media.src} />
        </video>
      ) : (
        children
      )}
    </>
  );
}
export function ProductPreview() {
  const [tab, setTab] = useState("Home");
  return (
    <section id="product" className="product-section section-wrap">
      <div className="section-heading centered">
        <p className="eyebrow">02 / YOUR PERSONAL FINANCE OS</p>
        <h2>
          A place for every number.
          <br />
          <em>And the story behind it.</em>
        </h2>
        <p>
          A connected desktop workspace, designed around your actual financial
          life.
        </p>
      </div>
      <div className="preview-selector" aria-label="Explore concept views">
        {tabs.map((t) => (
          <button aria-pressed={tab === t} key={t} onClick={() => setTab(t)}>
            {t}
            {tab === t && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="tab-indicator"
              />
            )}
          </button>
        ))}
      </div>
      <MediaPreview media={features[0].media}>
        <div className="desktop-frame">
          <div className="frame-toolbar">
            <div className="window-controls" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <span>MYRITH / PERSONAL WORKSPACE</span>
            <Concept>Product concept · synthetic data</Concept>
          </div>
          <div className="frame-body">
            <aside
              className="app-sidebar"
              aria-label="Concept illustration navigation"
            >
              <div className="brand">
                <Mark />
                <span>MYRITH</span>
              </div>
              <div className="app-profile">
                <span>J</span>
                <div>
                  Jordan’s workspace<small>DEMO PROFILE</small>
                </div>
              </div>
              {nav.map(([name, Icon]) => (
                <div
                  className={`app-nav-item ${name.startsWith(tab) ? "active" : ""}`}
                  key={name}
                >
                  <Icon size={15} />
                  {name}
                </div>
              ))}
              <div className="app-sidebar-bottom">
                <Sparkles size={15} />
                <span>
                  Tywin<small>Optional intelligence</small>
                </span>
              </div>
            </aside>
            <div className="app-main">
              <div className="app-breadcrumb">
                <span>
                  <PanelLeft size={13} /> Workspace / {tab}
                </span>
                <span>
                  <Search size={13} /> SYNTHETIC EXAMPLE
                </span>
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={tab}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.17 }}
                >
                  <div className="app-heading">
                    <div>
                      <p className="eyebrow">YOUR FINANCIAL WORLD, IN FOCUS</p>
                      <h3>
                        {tab === "Home"
                          ? "A little perspective."
                          : tab === "Trips"
                            ? "The next chapter."
                            : tab === "Spending"
                              ? "October, understood."
                              : "The long view."}
                      </h3>
                    </div>
                    <span className="date-pill">31 OCT 2026</span>
                  </div>
                  {tab === "Home" ? (
                    <>
                      <div className="summary-grid">
                        <div>
                          <span>
                            Net worth <ArrowUpRight size={12} />
                          </span>
                          <strong>₹24,80,000</strong>
                          <small>Last-confirmed · mixed source dates</small>
                        </div>
                        <div>
                          <span>Total assets</span>
                          <strong>₹27,30,000</strong>
                          <small>Banking + investments + other assets</small>
                        </div>
                        <div>
                          <span>Liabilities</span>
                          <strong>₹2,50,000</strong>
                          <small>Recorded obligations</small>
                        </div>
                      </div>
                      <div className="home-panel-grid">
                        <Portfolio compact />
                        <div className="accounts-panel">
                          <p className="eyebrow">BANKING / LAST-CONFIRMED</p>
                          {[
                            ["Everyday account", "₹2,40,000"],
                            ["Reserve account", "₹6,00,000"],
                          ].map(([n, v]) => (
                            <div key={n}>
                              <Landmark size={17} />
                              <span>
                                {n}
                                <small>User-confirmed · 31 Oct</small>
                              </span>
                              <strong>{v}</strong>
                            </div>
                          ))}
                          <p className="muted">Every balance has a source.</p>
                          <div className="trip-mini">
                            <Plane size={18} />
                            <span>
                              Japan, in the making
                              <small>₹85,000 paid / ₹3,00,000 budget</small>
                            </span>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : tab === "Investments" ? (
                    <Portfolio compact />
                  ) : tab === "Spending" ? (
                    <div className="preview-spending">
                      <div className="summary-grid">
                        <div>
                          <span>Observed expenses</span>
                          <strong>₹42,850</strong>
                          <small>Imported statements · partial coverage</small>
                        </div>
                        <div>
                          <span>Repayment</span>
                          <strong>₹15,000</strong>
                          <small>Not counted as another purchase</small>
                        </div>
                      </div>
                      {[
                        ["Groceries", "₹12,400", "29%"],
                        ["Dining & delivery", "₹9,650", "23%"],
                        ["Travel & transport", "₹8,300", "19%"],
                        ["Other", "₹12,500", "29%"],
                      ].map(([n, v, p]) => (
                        <div className="spend-row" key={n}>
                          <span>{n}</span>
                          <i style={{ width: p }} />
                          <strong>{v}</strong>
                        </div>
                      ))}
                      <p className="inline-note">
                        <CircleCheck size={14} /> Monthly bank/card import lives
                        inside Spending.
                      </p>
                    </div>
                  ) : (
                    <div className="trip-preview">
                      <div>
                        <span className="eyebrow">SAVED TRIP / JAPAN</span>
                        <h4>
                          Some plans deserve
                          <br />
                          <em>more than a spreadsheet.</em>
                        </h4>
                        <p>12–24 April 2027 · illustrative booking</p>
                      </div>
                      <div className="trip-stats">
                        <div>
                          <span>Total budget</span>
                          <strong>₹3,00,000</strong>
                        </div>
                        <div>
                          <span>Confirmed paid</span>
                          <strong>₹85,000</strong>
                        </div>
                        <div>
                          <span>Committed, unpaid</span>
                          <strong>₹40,000</strong>
                        </div>
                        <div>
                          <span>After payments & commitments</span>
                          <strong>₹1,75,000</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
              <div className="app-status">
                <span className="tiny-dot" />
                Local workspace concept
                <span>
                  All figures are synthetic. Desktop modules are planned.
                </span>
              </div>
            </div>
          </div>
        </div>
      </MediaPreview>
      <div className="preview-caption">
        <Concept>Interface concept, not a working desktop application</Concept>
        <span>
          DESIGNED FOR WINDOWS FIRST <ArrowUpRight size={13} />
        </span>
      </div>
    </section>
  );
}
