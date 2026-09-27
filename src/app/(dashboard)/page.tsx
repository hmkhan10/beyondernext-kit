import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { FadeIn } from '@/components/FadeIn';
import { CloneCommands } from '@/components/onboarding/CloneCommands';
import { EnvSetup } from '@/components/onboarding/EnvSetup';
import { GithubAccessCard } from '@/components/onboarding/GithubAccessCard';
import { NextSteps } from '@/components/onboarding/NextSteps';
import { Step } from '@/components/onboarding/Step';

// Reads the session cookie on every request, so it can never be statically
// prerendered. Telling Next up front avoids a build-time surprise.
export const dynamic = 'force-dynamic';

/**
 * The onboarding hub — everything a buyer sees between paying and running
 * the dev server.
 *
 * The layout above this page already gates on the session; the profile read
 * here is for the data, and the redirect stays as a second gate in case
 * someone links the layout later without it.
 *
 * No stats, no charts: those belong to the demo at /demo/dashboard on the
 * marketing site. This page has exactly one job — get the repository cloned
 * and configured.
 */
export default async function OnboardingPage() {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FadeIn>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Welcome to Beyondernext, {profile.email ?? 'developer'}! Let&apos;s get you set up.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Four steps. The first one confirms the repository invite that checkout created for
          you — if the clone in Step 2 is rejected, come back here.
        </p>
      </FadeIn>

      <Step
        number="1"
        title="Verify your repository access"
        description="Your username came from the checkout form. Confirm it matches the GitHub account that should receive the invite."
      >
        <GithubAccessCard
          username={profile.github_username}
          access={profile.github_access}
        />
      </Step>

      <Step
        number="2"
        title="Clone the repository"
        description="Run these from the directory where you want the project. The repository is private — the invite from Step 1 is what lets the clone through."
      >
        <CloneCommands />
      </Step>

      <Step
        number="3"
        title="Set up your environment"
        description="Copy the example file, then fill in the keys. Supabase is the only one the app cannot run without."
      >
        <EnvSetup />
      </Step>

      <Step
        number="4"
        title="Next steps"
        description="Documentation and support. Everything in the README assumes you have completed Steps 2 and 3."
      >
        <NextSteps />
      </Step>
    </div>
  );
}
