import 'server-only';
import { NextResponse } from 'next/server';
import { getUser, type AuthUser } from './get-user';

/**
 * Helpers for route handlers.
 *
 * Middleware only guards the page routes, so every API route that touches
 * user data has to authenticate itself. Returning a response rather than
 * throwing keeps the call sites free of try/catch noise.
 */

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function serverError(message = 'Internal server error'): NextResponse {
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function getAuthenticatedUser(): Promise<AuthUser | null> {
  return getUser();
}
