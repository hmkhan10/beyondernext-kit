import { Container, Section } from '@/components/design/section';
import { JsonLd } from '@/components/seo/json-ld';

export type FaqItem = {
  question: string;
  answer: string;
};

type FaqProps = {
  items: FaqItem[];
  /** Section heading. Defaults to "Frequently Asked Questions". */
  heading?: string;
  /** One line under the heading. Keep it short. */
  description?: string;
  className?: string;
};

export function buildFaqSchema(items: FaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

/**
 * Reusable FAQ block with AEO guarantees.
 *
 * Renders semantic HTML (h2, h3, p) and injects FAQPage JSON-LD so answer
 * engines parse the same content that readers see on the page.
 *
 * The schema goes through the shared JsonLd component instead of next/script.
 * In the App Router, next/script returns null during server rendering for
 * inline scripts, so the JSON-LD would only exist in the client payload and
 * raw HTML crawlers would miss it. A plain script tag ships in the static HTML.
 *
 * AEO contract: the first paragraph of every answer is 40 to 60 words.
 * Put extra paragraphs in the same string, separated by a blank line.
 */
export function FAQ({ items, heading = 'Frequently Asked Questions', description, className }: FaqProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <Section aria-labelledby="faq-heading" className={className}>
      <Container>
        <JsonLd schema={buildFaqSchema(items)} />
        <div className="max-w-[62ch] space-y-3">
          <h2 id="faq-heading" className="text-2xl font-medium text-foreground">
            {heading}
          </h2>
          {description ? (
            <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="mt-8 space-y-6">
          {items.map((item, index) => (
            <article
              key={item.question}
              className="border-b border-border pb-6 last:border-none last:pb-0"
            >
              <h3 className="text-base font-medium text-foreground">{item.question}</h3>
              <div className="mt-2 space-y-3">
                {item.answer.split(/\n\s*\n/).map((paragraph, paragraphIndex) => (
                  <p
                    key={`${index}-${paragraphIndex}`}
                    className="text-sm leading-relaxed text-muted-foreground"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </div>
      </Container>
    </Section>
  );
}
