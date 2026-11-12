import { Plus } from "lucide-react";
import { faqs } from "@/content/product";
export function FAQ() {
  return (
    <section className="faq-section section-wrap">
      <div>
        <p className="eyebrow">A FEW GOOD QUESTIONS</p>
        <h2>
          The details
          <br />
          <em>matter.</em>
        </h2>
      </div>
      <div className="faq-list">
        {faqs.map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <Plus size={18} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
