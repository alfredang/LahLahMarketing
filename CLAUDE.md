# CLAUDE.md

**LahLah Marketing**: a Mac and Windows app (Tauri 2 shell, Node/TypeScript server compiled with bun, React + Vite) that takes a topic through eight steps to a scheduled video post. Companion app for the course TGS-2023036657. Sibling of LahLah Drama (`../lahlahdramaapp`, same shell and release flow), LahLah Video (`../lahlahvideoapp`) and LahLah Post (`~/projects/tertiary/lahlahpost`).

## Commands

```bash
npm start                # http://localhost:4757 (PORT to change); restart after a server change, or use npm run dev
npm test                 # vitest with stand-ins; never signs in, spends or posts
npm run typecheck
npm run desktop:build    # needs cargo and bun on PATH
npm run icon             # from the phone master icon
```

Testing by hand: set `LAHLAH_MARKETING_HOME`, `LAHLAH_MARKETING_CONFIG`, `LAHLAH_POST_URL` (a local LahLah Post), `LAHLAH_VIDEO_CONTROL` (a stand-in) and `LAHLAH_NO_BROWSER=1`.

## Layout

- `shared/types.ts` the campaign, its eight steps and their states. `shared/platforms.ts` the video sites that take a key. `shared/formats.ts` the kinds of video a person can pick: what each one means for the ideas, the scene order and the opening words of every prompt (add a kind there, plus an icon in `src/icons.tsx`).
- `server/flow.ts` the flow; every state change goes through it. `agents.ts` the three agents and their prompts. `writers.ts` who they ask. `mcp.ts` the MCP client with its OAuth sign-in. `post.ts` LahLah Post. `lahlahVideo.ts` LahLah Video. `film/` the video sites. `api.ts` routes. `store.ts` all campaign files.
- `src/` the page. `FlowMap.tsx` is the picture of the flow; `panels.tsx` has one panel per step.
- `ios/`, `android/` the phone apps that follow the posts.

## Rules to keep

- **Money**: nothing is filmed without `quote()` and a yes to exactly that total. An unknown price needs its own yes ("unknown"). Never weaken this.
- **Posting**: only on a button press, under a summary of what goes where. One finished video makes one post: the idempotency key changes only after a post failed or was cancelled (`postsEnded`).
- **LahLah Video**: never replace an open project without the `replaces` confirmation. Do not rename `lahlah-edit/1` fields.
- **Kinds of video**: an AI presenter says they are AI and never claims to have used the product; phone style is never a customer review; event facts come only from the brief.
- **Research honesty**: links that do not exist are dropped; a view count is shown only with its source.
- **Secrets**: never returned by the API, logged or put in a campaign. Error text goes through `redact()`. `childEnv()` strips keys so a subscription is never billed to a key.
- **Tested means run**: `tested: true` only for what was really run. The README's "What was tested" section says the same.
- **Branding**: LahLah Ember, in `src/tokens.css`. Starts in light. Text on ember is ink, never white. Version at the bottom left. "Restart to update", never by itself. No native select, no `window.confirm`, no jargon on screen.

## Release

Change the version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml` (and the lock files), then push a tag `vX.Y.Z`. Secrets `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` sign the updates. A push to `release-test/**` builds and tests without publishing. Keep the installer names: the README, the TMS and the courseware link to `releases/latest/download/`.
