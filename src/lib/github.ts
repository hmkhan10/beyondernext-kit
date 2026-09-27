import 'server-only';

export type GithubAccess = 'none' | 'pending' | 'granted' | 'failed';

export type InviteResult = {
  access: GithubAccess;
  /** Shown to the user when the invite could not be sent. */
  message: string;
};

/**
 * GitHub's username rules: 1-39 chars, alphanumerics and single hyphens,
 * no leading/trailing hyphen. Checked here rather than trusting the
 * checkout field — a malformed name still reaches the API below otherwise.
 */
const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function isValidGithubUsername(value: string): boolean {
  return USERNAME_RE.test(value);
}

/**
 * Ask GitHub for a collaborator invite on the private repository.
 *
 * `PUT /repos/{owner}/{repo}/collaborators/{username}` is idempotent: 201
 * means a new invitation, 204 means they are already a collaborator. Both
 * are "access granted" from the buyer's point of view, so both return
 * `granted`.
 *
 * `permission: 'pull'` is deliberate: buyers can clone and read, never push.
 *
 * Everything is env-gated. Without GITHUB_TOKEN this returns `pending`
 * with a message the onboarding page can show, instead of throwing — a
 * buyer should still be able to read the clone commands while the seller
 * finishes wiring the token.
 *
 * The token needs `repo` (classic) or Contents+Administration read/write
 * (fine-grained) on the target repository.
 */
export async function inviteCollaborator(username: string): Promise<InviteResult> {
  // GITHUB_ACCESS_TOKEN is the name used in the root .env.local; GITHUB_TOKEN
  // is what Vercel and GitHub Actions already call it. Accept either so the
  // same checkout works in both places.
  const token = process.env.GITHUB_TOKEN ?? process.env.GITHUB_ACCESS_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY ?? 'hmkhan10/beyondernext';

  if (!token) {
    return {
      access: 'pending',
      message: 'Invite not sent: GITHUB_TOKEN is not set on the server.',
    };
  }

  if (!isValidGithubUsername(username)) {
    return { access: 'failed', message: 'That does not look like a GitHub username.' };
  }

  try {
    const response = await fetch(
      `https://api.github.com/repos/${repository}/collaborators/${encodeURIComponent(username)}`,
      {
        method: 'PUT',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
        },
        body: JSON.stringify({ permission: 'pull' }),
        // GitHub's docs ask for this explicitly; without it the response
        // can be cached and a retry reads a stale 201.
        cache: 'no-store',
      }
    );

    if (response.status === 201 || response.status === 204) {
      return {
        access: 'granted',
        message:
          response.status === 201
            ? 'Invitation sent. Accept it from your GitHub notifications.'
            : 'Already a collaborator on the repository.',
      };
    }

    // 404 = bad repository name or the token cannot see it. 403/401 = the
    // token exists but lacks scope. 422 = GitHub rejected the username.
    const detail = await response.text().catch(() => '');
    console.error(
      `[github] Invite failed (${response.status}) for ${username} on ${repository}:`,
      detail.slice(0, 300)
    );

    if (response.status === 422) {
      return { access: 'failed', message: 'GitHub rejected that username.' };
    }
    if (response.status === 404) {
      return {
        access: 'failed',
        message: `Repository ${repository} not found, or the token cannot access it.`,
      };
    }

    return {
      access: 'failed',
      message: 'GitHub refused the invite. Check GITHUB_TOKEN and its repository access.',
    };
  } catch (err) {
    console.error('[github] Invite request failed:', err);
    return {
      access: 'pending',
      message: 'Could not reach GitHub. Try again in a moment.',
    };
  }
}
