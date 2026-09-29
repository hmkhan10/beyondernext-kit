import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service-role';
import { createClient } from '@/lib/supabase/server';
import { sendGitHubInvite } from '@/lib/github';

const USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export async function POST(request: Request) {
  try {
    let body: { username?: unknown; email?: unknown };
    try {
      body = (await request.json()) as { username?: unknown; email?: unknown };
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    const username =
      typeof body.username === 'string' ? body.username.trim().replace(/^@/, '') : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

    if (!username) {
      return NextResponse.json(
        { success: false, error: 'Enter your GitHub username.' },
        { status: 400 }
      );
    }

    if (!USERNAME_RE.test(username)) {
      return NextResponse.json(
        { success: false, error: 'Usernames are 1-39 characters: letters, numbers or single hyphens.' },
        { status: 400 }
      );
    }

    try {
      const admin = createServiceClient();

      const { data: profile } = await admin
        .from('profiles')
        .select('id, plan, auth_status')
        .eq('email', email)
        .maybeSingle();

      const row = profile as unknown as { id: string; plan: string; auth_status: string } | null;

      if (!row || row.plan !== 'pro') {
        return NextResponse.json(
          { success: false, error: 'Repository access is included with a paid account.' },
          { status: 403 }
        );
      }

      const now = new Date().toISOString();

      const { error: writeError } = await admin
        .from('profiles')
        .update({ github_username: username, github_access_at: now } as never)
        .eq('id', row.id);

      if (writeError) {
        console.error('[invite] Failed to save username:', writeError.message);
        return NextResponse.json(
          { success: false, error: 'Could not save your username. Please try again.' },
          { status: 500 }
        );
      }

      const inviteSent = await sendGitHubInvite(username);

      if (!inviteSent) {
        console.error('[invite] GitHub API rejected the invite');
        return NextResponse.json(
          { success: false, error: 'Invalid GitHub username or token configuration.' },
          { status: 400 }
        );
      }

      const { error: accessError } = await admin
        .from('profiles')
        .update({ github_access: 'pending', github_access_at: now } as never)
        .eq('id', row.id);

      if (accessError) {
        console.error('[invite] Failed to update github_access:', accessError.message);
      }

      return NextResponse.json({
        success: true,
        status: 'pending',
        message: 'Invitation sent. Accept it from your GitHub notifications.',
      });
    } catch (err) {
      console.error('[invite] Processing error:', err);
      return NextResponse.json(
        { success: false, error: 'Something went wrong. Please try again.' },
        { status: 500 }
      );
    }
  } catch (err) {
    console.error('[invite] Unhandled error:', err);
    return NextResponse.json(
      { success: false, error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
