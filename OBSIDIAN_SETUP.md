# OBSIDIAN COMMAND — Preview Setup

This feature is intentionally isolated on `feature/obsidian-ai-studio`. Do not merge it into `main` until the Preview deployment and access checks have been tested.

## Vercel Preview environment variables

Configure these in the Vercel project under **Settings → Environment Variables**, selecting **Preview** (not Production for the initial test):

| Variable | Required | Purpose |
| --- | --- | --- |
| `MASSYNE_STUDIO_ACCESS_CODE` | Yes | Existing private Studio access code; use a long random value (at least 12 characters). |
| `MASSYNE_STUDIO_GITHUB_TOKEN` | Yes | Fine-grained GitHub token scoped only to `massyne168/portfolio-massyne`, with Contents: Read and write. The token remains server-side. |
| `MASSYNE_AI_API_KEY` | Yes | API key for an OpenAI-compatible Chat Completions provider. |
| `MASSYNE_AI_MODEL` | Yes | Exact model identifier supported by that provider. |
| `MASSYNE_AI_BASE_URL` | No | Provider API base URL. Defaults to `https://api.openai.com/v1`. |

After saving variables, redeploy the Preview deployment for the branch. Never put provider keys or GitHub tokens in HTML, JavaScript, committed files, or chat messages.

## Current V1 scope

- The existing Studio session gate is reused; `/obsidian.html` is not independently public to unauthenticated users.
- Repository files are read from the active Studio deployment branch on the server. The browser sends file paths, not trusted file contents.
- Only approved text extensions are readable; environment files, repository metadata, dependency folders and backup folders are blocked.
- Up to four files (80 KB each) can be loaded as context.
- The AI endpoint accepts a bounded chat history and uses a configurable OpenAI-compatible `/chat/completions` endpoint.
- V1 is **read-only**: it explains and proposes changes but cannot edit files, run commands, commit or deploy. This avoids granting execution privileges before a reviewed patch-and-approval workflow is implemented and tested.

## Validation checklist

1. Open the branch's Vercel Preview URL and visit `/studio.html`.
2. Sign in with the Preview access code.
3. Open **Obsidian AI** from the Studio navigation.
4. Confirm the AI engine status reports configured.
5. Load a small text file such as `style.css` or `script.js`.
6. Ask a question about the loaded file and verify the answer references its actual content.
7. Confirm `/api/obsidian-chat` rejects requests without the Studio session.
8. Confirm the public homepage remains unchanged.

Do not test this by adding secrets to source control. Do not merge to `main` until the checklist passes.
