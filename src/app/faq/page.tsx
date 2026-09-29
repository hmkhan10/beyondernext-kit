import type { Metadata } from 'next';
import { Container, Section } from '@/components/design/section';
import { FAQ, type FaqItem } from '@/components/seo/faq';
import { generateSeoMetadata } from '@/lib/seo';

export const metadata: Metadata = generateSeoMetadata({
  title: 'Frequently Asked Questions',
  description:
    'Answers about accounts, billing, and data in Your App: changing plans, protecting your records, and cancelling a subscription.',
  path: '/faq',
});

const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'How do I change my plan?',
    answer:
      'Open Settings, select the Billing tab, and choose the plan that fits your team. Changes take effect immediately and your invoice is prorated for the rest of the current cycle. You can move back to the free plan at any time without losing access to your data.',
  },
  {
    question: 'How is my data protected?',
    answer:
      'All traffic is encrypted with TLS, and passwords are hashed with modern algorithms before they are stored. Row level security keeps every account isolated at the database, so one user can never read another user records. Production credentials stay on the server and are never shipped to the browser.',
  },
  {
    question: 'How do I cancel my subscription?',
    answer:
      'Cancel from the Billing tab in Settings and confirm the change. Your plan stays active until the end of the billing period you already paid for, then the account returns to the free plan. Nothing is deleted, and you can subscribe again at any time from the same page.',
  },
];

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Section>
        <Container>
          <div className="max-w-[62ch] space-y-4">
            <h1 className="text-3xl font-medium text-foreground">Your App FAQ</h1>
            <p className="text-base leading-relaxed text-muted-foreground">
              Answers to the questions users ask most about accounts, billing, and data in Your
              App. Each answer covers the standard workflow you follow inside the product, from
              changing a plan to cancelling a subscription. If something here does not match what
              you see, contact support and the team will help.
            </p>
          </div>
        </Container>
      </Section>

      <FAQ items={FAQ_ITEMS} />
    </main>
  );
}
