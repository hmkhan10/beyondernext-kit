# AI-native development (in-loop engineering + Stitch)

The kit is AI-native by default. Every clone ships the files that make an AI
assistant follow the in-loop protocol and design with Stitch, without any extra
setup.

## What ships in the kit

Agent instruction files (auto-read by their tools):

| File | Tool |
| --- | --- |
| `.inloop` | Universal context, read by every agent |
| `.cursorrules` | Cursor |
| `CLAUDE.md` | Claude Code |
| `AGENTS.md` | OpenCode, Codex, and other AGENTS.md-aware tools |
| `.windsurfrules` | Windsurf |
| `.github/copilot-instructions.md` | GitHub Copilot |
| `docs/ai.md` | This guide |

MCP configuration (Stitch design server, auto-discovered):

| File | Tool |
| --- | --- |
| `.cursor/mcp.json` | Cursor |
| `.mcp.json` | Claude Code |
| `.gemini/settings.json` | Gemini CLI |
| `opencode.json` | OpenCode |

VS Code is the one tool with no shipped file: the kit does not contain a
`.vscode/` directory. Create `.vscode/mcp.json` and copy the `mcpServers` block
from `.mcp.json` if you want Stitch there too.

The Stitch server is `@_davideast/stitch-mcp` (proxy), which reads
`STITCH_API_KEY` from the environment and exposes `generate_screen_from_text`,
`edit_screens`, `generate_variants`, `get_screen_code`, `get_screen_image`,
`build_site`, and design-system tools.

## In-loop engineering protocol

The protocol lives in `.inloop` section 5 and is mandatory, not optional:

```
research -> validate -> think -> plan -> design -> code -> verify -> (repeat)
```

1. Research: read `.inloop`, `.cursorrules`, and the relevant source. Find the
   existing pattern and copy it.
2. Validate: state the goal, the acceptance check, and the exact files that will
   change. Ask if the goal is unclear.
3. Think: state the data flow and what could break.
4. Plan: break the work into small, verifiable steps.
5. Design: for any UI, page, layout, or visual change, use Stitch first.
6. Code: implement one step at a time. Run `npm run build` and
   `npx tsc --noEmit` after every major change.
7. Verify: confirm the affected route returns the expected status code, no em
   dashes, no banned words, and `npm run db:types:check` if schema or types
   changed.
8. Repeat until every check passes.

## Approvals

The user is always in the loop. The agent asks before schema, auth, webhook,
middleware, dependency, file-deletion, or deploy changes, and before any step
touching more than five files. Otherwise it proceeds and reports what changed
and which check proves it works.

## Stitch setup (one time, user side)

1. Get an API key from https://stitch.withgoogle.com/settings, or run the OAuth
   wizard:

```bash
npx @_davideast/stitch-mcp init
```

2. Put the key in `.env.local`:

```
STITCH_API_KEY=your-key
```

3. Open the project in your AI tool. The config files for Cursor, Claude Code,
   Gemini CLI, and OpenCode are already in the clone, so Stitch is available
   immediately there. VS Code needs the one extra file noted above.

4. Verify with the doctor command:

```bash
npx @_davideast/stitch-mcp doctor
```

## Tool-specific notes

- Cursor: reads `.cursor/mcp.json` automatically.
- VS Code: reads `.vscode/mcp.json`, but that file is not in the clone. Create it
  from the `.mcp.json` block described above.
- Claude Code: reads `.mcp.json` and `CLAUDE.md` automatically.
- Gemini CLI: reads `.gemini/settings.json` and `GEMINI.md` if present.
- OpenCode: reads `opencode.json` at the project root.
- Codex: reads `AGENTS.md`.

## Rules the agent must follow when designing

- Before writing any component, page, or layout, generate the design with
  Stitch and iterate until the user approves.
- Pull the generated code with `get_screen_code` and adapt it to the kit's
  design tokens (`bg-background`, `text-foreground`, `border-border`,
  `bg-primary`, `text-muted-foreground`). Never paste Stitch output verbatim if
  it hardcodes colors.
- Never hardcode a hex value in a component.
- If Stitch is not authenticated, tell the user to run
  `npx @_davideast/stitch-mcp init` and stop. Do not fall back to guessing a
  layout.

## What this gives you over ShipFast and Supastarter

The kit is not only code. It ships the operating system for the AI that builds
on top of it: a mandatory in-loop protocol, per-tool instruction files, and
live Stitch design through MCP. The user tells their own AI to build a page, and
the AI is configured to research, plan, design in Stitch, get approval, code,
and verify, instead of guessing a layout and hoping it compiles.