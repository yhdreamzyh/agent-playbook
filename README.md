# agent-playbook

> Make any repository AI-agent ready in 60 seconds.

AI coding agents are only as good as the repo context you give them. `agent-playbook` scans a project locally and generates a practical onboarding file for agents and contributors: commands, architecture hints, workflows, safe starter tasks, and risks.

<p align="center">
  <strong>Run it. Commit AGENTS.md. Help agents contribute safely.</strong>
</p>

## Why This Gets Stars

- **Timely:** every serious repo now needs instructions for AI coding agents.
- **Local-first:** no API key, no upload, no vendor lock-in.
- **PR-friendly:** contributors can run it and open a useful `AGENTS.md` PR in minutes.
- **Useful on day one:** detects commands, package managers, frameworks, risk gaps, and README command drift.

## Quick Start

```bash
npm install
npm run build
node dist/cli.js scan .
node dist/cli.js write .
```

After publishing:

```bash
npx agent-playbook write .
```

## Commands

```bash
agent-playbook scan .
agent-playbook write . --output AGENTS.md
agent-playbook tasks .
agent-playbook check .
```

## Example Output

```md
# AGENTS.md

## Setup
- npm install

## Everyday Commands
- Build: `npm run build`
- Test: `npm test`

## Agent Workflow
- Read this file and the README before editing.
- Prefer the smallest focused change that solves the task.
- Run the most specific relevant test first.
```

## What It Detects

- JavaScript, TypeScript, Python, Rust, Go, Java, and Ruby signals.
- npm, pnpm, yarn, bun, pip, poetry, uv, cargo, and go modules.
- Common frameworks including Next.js, React, Vue, Svelte, Express, Vite, FastAPI, Django, and Pytest.
- README commands that reference missing `package.json` scripts.

## Launch Ideas

- Post: “I built a tool that makes any GitHub repo AI-agent ready in 60 seconds.”
- Demo: run `agent-playbook write .` on a popular small repo and open a helpful PR.
- Badge: add “Agent-ready” once `AGENTS.md` exists and commands are verified.

## Development

```bash
npm install
npm run build
npm test
```

## Roadmap

- Markdown badge and SVG scorecard.
- More scanners for monorepos and workspaces.
- Optional model-powered summary mode.
- GitHub Action that comments agent-readiness checks on pull requests.

## License

MIT
