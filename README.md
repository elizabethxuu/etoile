# Etoile

**Your go-to AI for demos.**

Etoile is a browser-based demo intelligence workspace for sales engineers, demo leads, and product teams preparing for high-stakes enterprise conversations.

It turns two kinds of source material into a more relevant demo strategy:

- **Executive transcripts:** podcasts, interviews, keynotes, and earnings calls.
- **RFPs and procurement notes:** requirements, evaluation criteria, timelines, and named systems.

## What it does

1. **Read the room.** Extract each executive's priorities, pain points, repeated language, and skepticism, with quotes and source details.
2. **Follow the buying signal.** Identify must-have requirements, evaluation criteria, timelines, budget signals, and named systems from the RFP.
3. **Compare said with funded.** Separate aligned priorities, unfunded ambitions, and funded requirements that leaders have not discussed publicly.
4. **Write the Overture.** Create a scene-by-scene demo talk track with hooks, navigation/click guidance, product moments, objections, persona switches, and timing.

## Three working modes

- **Overture:** the complete scene-by-scene talk track.
- **Brief me:** a concise room brief and source receipts, under 200 words.
- **What's coming?:** evidence-backed predictions about themes that may become future buying priorities.

Every Overture includes a **Pre-flight** checklist and **Backstage** cues (marked off screen or on screen) so persona switches, logins and permission changes happen out of view. **Rehearsal mode** walks the Overture scene by scene with timers, the Pre-flight checklist, persona switch cards and a full talk track panel.

The Studio also supports transcript file uploads (.txt, .md, .vtt, .srt), a fictional sample, streaming generation, Markdown copy, and Markdown download.

## Product principles

- **Source-grounded:** never invent a quote; mark unsupported conclusions as inferred.
- **Audience-first:** use the customer's vocabulary rather than vendor jargon.
- **Server-assisted:** Vercel API routes handle Anthropic requests and OAuth integrations. A user-provided Anthropic key is forwarded for the request and is not stored by the server; users may optionally remember it in local browser storage. An owner-managed `ANTHROPIC_API_KEY` can be configured in Vercel instead.
- **Confidentiality-aware:** integration access is read-only in the current implementation. OAuth tokens are encrypted into secure, HttpOnly, browser-scoped cookies. This is an MVP connection model, not multi-user enterprise identity or centralized token management. Users should review provider terms and organizational policies before connecting confidential or regulated material.

## How it's built

A static site with lightweight Vercel serverless API routes:

- `index.html` and `style.css` provide the product site and Studio.
- `app.js` streams responses from Étoile's same-origin generation API and manages connected-source search.
- `api/generate.js` forwards generation requests to Anthropic without storing API keys.
- `api/integrations.js` provides OAuth connection, encrypted browser-session token handling, and read-only search for Salesforce, Google Drive and Notion.
- `prompt.js` contains the system prompt and three output modes.
- `md.js` renders Markdown while escaping model output.
- `sample.js` contains a fully fictional sample Overture.

Run locally with `npx serve .` and open the printed address. Pushes to `main` deploy to Vercel automatically.

Built by [Elizabeth Xu](https://www.elizabeth-xu.com).


## Connected sources (MVP)

Étoile can connect to Salesforce, Google Drive and Notion through OAuth. It searches Salesforce Accounts and Opportunities, Google Drive metadata plus Google Docs/plain-text excerpts, Notion pages shared with the integration, and optional public-web results via Tavily. Search results can be added to the Studio meeting context with links back to the originals.

The current integration implementation is read-only. It does not create or update CRM records, Notion pages, or Drive files. Public-web research is optional and requires a configured Tavily API key. See [VERCEL_SETUP.md](./VERCEL_SETUP.md) for the required OAuth credentials and redirect URI.

**Important:** the current encrypted-cookie token store is intended for an early pilot on one browser. Before a multi-user or enterprise launch, replace it with authenticated user accounts and a managed encrypted server-side token store, add audit logs and per-user access controls, and complete provider security review.
