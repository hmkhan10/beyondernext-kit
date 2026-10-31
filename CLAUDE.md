# Beyondernext Kit: AI Agent Instructions

Before doing ANY task, read and internalize `.inloop` and `.cursorrules`, both at the repository root. All coding, design, and planning decisions must follow them.

## Mandatory rules (non-negotiable)

1. Read `.inloop` and `.cursorrules` before starting any task.
2. Follow the In-Loop Engineering protocol: research, validate, think, plan, design, code, verify, repeat. No step is skipped.
3. Never commit, push, or deploy unless the user asked. Never delete a file unless authorized.
4. Run `npm run build` and `npx tsc --noEmit` after every major change. Both must pass before reporting done.
5. Get explicit user approval before schema, auth, webhook, middleware, dependency, file-deletion, or deploy changes, and before any step touching more than five files.
6. For any UI, page, layout, or visual work, use the Stitch MCP server first (`.mcp.json`, `.cursor/mcp.json`, `.gemini/settings.json`, `opencode.json`). Generate and iterate the design, pull code with `get_screen_code`, then adapt to the kit's design tokens. Never hand-code a layout from scratch when Stitch can produce it.
7. Never hardcode colors. Use `bg-background`, `text-foreground`, `border-border`, `bg-primary`, `text-muted-foreground`.
8. Never use em dashes. Never use: seamless, unleash, elevate, game-changer, robust, cutting-edge, delve, navigate, landscape, foster, empower, next-level.

## Quick reference

- Stack: Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3.4, Supabase, optional Clerk, Stripe, provider webhook adapters (Polar, DodoPay, Lemon Squeezy, Paddle, PayPal).
- Auth: always `getUser()` from `src/lib/auth/get-user.ts`.
- Database: types from `src/lib/supabase/types`, admin client for writes, server client for reads.
- SEO: always `generateSeoMetadata()` from `src/lib/seo`.
- Forms: react-hook-form + zod + shadcn Form.
- Checks: `npm run check` (lint, typecheck, db:types:check, build).

## Stitch setup (one time, user side)

```
npx @_davideast/stitch-mcp init
```

Set `STITCH_API_KEY` in `.env.local` to skip OAuth. Config files for Cursor, Claude
Code, Gemini CLI, and OpenCode are already in this repo. VS Code has no shipped
config: create `.vscode/mcp.json` from `.mcp.json`. Full guide: `docs/ai.md`.