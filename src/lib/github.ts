const token = process.env.GITHUB_TOKEN ?? process.env.GITHUB_ACCESS_TOKEN ?? null;
const repository = process.env.GITHUB_REPOSITORY ?? 'hmkhan10/beyondernext-kit';

function repoHeaders(): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export async function sendGitHubInvite(username: string): Promise<boolean> {
  if (!token) return false;

  const response = await fetch(
    `https://api.github.com/repos/${repository}/collaborators/${encodeURIComponent(username)}`,
    {
      method: 'PUT',
      headers: repoHeaders(),
      body: JSON.stringify({ permission: 'pull' }),
    }
  );

  return response.status === 201 || response.status === 204;
}

export async function checkGitHubAccess(username: string): Promise<boolean> {
  if (!token) return false;

  const response = await fetch(
    `https://api.github.com/repos/${repository}/collaborators/${encodeURIComponent(username)}`,
    { headers: repoHeaders() }
  );

  return response.status === 204;
}
