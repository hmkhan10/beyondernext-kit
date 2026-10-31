# AGENTS.md

This repository is a Beyondernext kit. Every agent working on it must follow the rules below and the full protocol in `.inloop`.

## Before any task

1. Read `.inloop` and `.cursorrules`, both at the repository root.
2. State the goal and the acceptance check in one sentence.
3. Follow the In-Loop Engineering protocol: research, validate, think, plan, design, code, verify, repeat.

## Mandatory rules

- Never commit, push, or deploy unless the user asked. Never delete a file unless authorized.
- Run `npm run build` and `npx tsc --noEmit` after every major change. Both must pass before reporting done.
- Get explicit user approval before schema, auth, webhook, middleware, dependency, file-deletion, or deploy changes, and before any step touching more than five files.
- For any UI, page, layout, or visual work, use the Stitch MCP server first. Generate and iterate the design, pull code with `get_screen_code`, then adapt to the kit's design tokens. Never hand-code a layout from scratch when Stitch can produce it.
- Never hardcode colors. Use `bg-background`, `text-foreground`, `border-border`, `bg-primary`, `text-muted-foreground`.
- Never use em dashes. Never use: seamless, unleash, elevate, game-changer, robust, cutting-edge, delve, navigate, landscape, foster, empower, next-level.
- Auth always goes through `getUser()` from `src/lib/auth/get-user.ts`.
- Database types come from `src/lib/supabase/types`. Admin client for writes, server client for reads.
- SEO always goes through `generateSeoMetadata()` from `src/lib/seo`.
- Forms use react-hook-form + zod + shadcn Form.

## Checks

```
npm run check   # lint, typecheck, db:types:check, build
```

## Stitch setup (one time)

```
npx @_davideast/stitch-mcp init
```

Set `STITCH_API_KEY` in `.env.local` to skip OAuth. MCP config files for Cursor,
Claude Code, Gemini CLI, and OpenCode are already in this repo. VS Code has no
shipped config: create `.vscode/mcp.json` from `.mcp.json`. Full guide:
`docs/ai.md`.