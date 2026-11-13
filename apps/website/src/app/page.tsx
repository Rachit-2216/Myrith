import Link from "next/link";
import {
  ArrowRight,
  Fingerprint,
  GitBranch,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import {
  Closing,
  ConnectedRecords,
  HeroExperience,
  InvestmentView,
  Questions,
  Reveal,
  RewardsView,
  StatementReview,
  StoryHeading,
  TripView,
  TywinExperience,
  WealthExperience,
} from "@/components/experience";
export default function Home() {
  return (
    <>
      <HeroExperience />
      <div className="principles section-wrap">
        <span>
          <GitBranch size={18} /> A source behind every number
        </span>
        <span>
          <Fingerprint size={18} /> A workspace that feels personal
        </span>
        <span>
          <ShieldCheck size={18} /> Intelligence on your terms
        </span>
      </div>
      <ConnectedRecords />
      <section id="spending" className="story section-wrap">
        <Reveal>
          <StoryHeading
            eyebrow="SPENDING / MAKE SENSE OF THE MONTH"
            title={
              <>
                Less logging.
                <br />
                <span>More understanding.</span>
              </>
            }
          >
            Bring monthly statements into Spending. Review what belongs
            together, catch what doesn’t, and understand where your money went.
          </StoryHeading>
          <div className="story-surface">
            <StatementReview />
          </div>
        </Reveal>
      </section>
      <section id="investments" className="story section-wrap">
        <Reveal>
          <StoryHeading
            eyebrow="INVESTMENTS / THE POSITION YOU ACTUALLY HOLD"
            title={
              <>
                Clarity in every holding.
                <br />
                <span>Context in every curve.</span>
              </>
            }
          >
            Your holdings, allocation and recorded history, reconciled across
            sources. Look beneath the total without losing the whole picture.
          </StoryHeading>
          <div className="story-surface">
            <InvestmentView />
          </div>
        </Reveal>
      </section>
      <section id="rewards" className="story section-wrap">
        <Reveal>
          <StoryHeading
            eyebrow="CARDS & REWARDS / VALUE BEYOND THE BALANCE"
            title={
              <>
                A real card.
                <br />
                <span>A clearer way to value it.</span>
              </>
            }
          >
            See what your HDFC Bank INFINIA Metal Reward Points mean for an
            eligible trip, and how that differs from statement cashback.
          </StoryHeading>
          <div className="story-surface">
            <RewardsView />
          </div>
        </Reveal>
      </section>
      <section id="trips" className="story section-wrap">
        <Reveal>
          <StoryHeading
            eyebrow="TRIPS & GOALS / PLANS WITH A PLACE TO LIVE"
            title={
              <>
                The trip in your head.
                <br />
                <span>The numbers, together.</span>
              </>
            }
          >
            Save the plan, connect the bookings and trace the payments. Know
            what’s paid, what’s committed and what’s still yours to work with.
          </StoryHeading>
          <div className="story-surface">
            <TripView />
          </div>
        </Reveal>
      </section>
      <section id="tywin" className="story section-wrap">
        <Reveal>
          <StoryHeading
            eyebrow="MEET TYWIN / OPTIONAL INTELLIGENCE"
            title={
              <>
                Ask across your world.
                <br />
                <span>Follow the answer home.</span>
              </>
            }
          >
            Ask a question, inspect the evidence and stay in control of changes.
            Useful intelligence starts with context you can trust.
          </StoryHeading>
          <div className="story-surface">
            <TywinExperience />
          </div>
        </Reveal>
      </section>
      <section id="wealth-lab" className="story section-wrap">
        <Reveal>
          <div className="story-surface">
            <WealthExperience />
          </div>
        </Reveal>
      </section>
      <section id="privacy" className="privacy-story section-wrap">
        <Reveal>
          <div className="privacy-intro">
            <LockKeyhole size={26} />
            <div>
              <p className="eyebrow">PERSONAL BY DESIGN</p>
              <h2>
                Your financial life.
                <br />
                <span>Your boundaries.</span>
              </h2>
            </div>
            <p>
              Local ownership, explicit connections and optional intelligence. A
              clear distinction between your records and the services you choose
              to involve.
            </p>
          </div>
          <div className="privacy-grid">
            <article>
              <Fingerprint />
              <h3>A home for your records</h3>
              <p>
                A local vault for your financial world, with backups and
                recovery under your control.
              </p>
            </article>
            <article>
              <GitBranch />
              <h3>Connections with context</h3>
              <p>
                Source dates and ownership stay visible. External services have
                a defined purpose and scope.
              </p>
            </article>
            <article>
              <ShieldCheck />
              <h3>Permission before action</h3>
              <p>
                Review proposed changes. Choose what an assistant can see and
                which provider handles a request.
              </p>
            </article>
          </div>
          <Link href="/privacy" className="text-link">
            Read the privacy approach <ArrowRight size={15} />
          </Link>
        </Reveal>
      </section>
      <section className="faq-section section-wrap">
        <Reveal>
          <div className="faq-heading">
            <p className="eyebrow">A FEW GOOD QUESTIONS</p>
            <h2>Understand the approach.</h2>
          </div>
          <Questions />
        </Reveal>
      </section>
      <Closing />
    </>
  );
}
