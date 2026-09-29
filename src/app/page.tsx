import Link from 'next/link';
import type { Metadata } from 'next';
import { Container, Section, SectionHeading } from '@/components/design/section';
import { Button } from '@/components/ui/button';
import { generateSeoMetadata } from '@/lib/seo';

export const metadata: Metadata = generateSeoMetadata({
  title: 'Your App',
  description:
    'Your App keeps projects, billing, and account settings in one place for you and your team. Sign in to reach your dashboard, manage your subscription, and update your profile. Create a free account to get started, then upgrade whenever your work outgrows the free plan.',
  path: '/',
});

export default function HomePage() {
  return (
    <main>
      <Section>
        <Container>
          <SectionHeading
            as="h1"
            align="center"
            title="Your App"
            description="Your App keeps projects, billing, and account settings in one place for you and your team. Sign in to reach your dashboard, manage your subscription, and update your profile. Create a free account to get started, then upgrade whenever your work outgrows the free plan."
          />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/signup">Create account</Link>
            </Button>
          </div>
        </Container>
      </Section>
    </main>
  );
}
