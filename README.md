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

The Studio also supports transcript file uploads (.txt, .md, .vtt, .srt), a fictional sample, streaming generation, Markdown copy, and Markdown download.

## Product principles

- **Source-grounded:** never invent a quote; mark unsupported conclusions as inferred.
- **Audience-first:** use the customer's vocabulary rather than vendor jargon.
- **Browser-first:** the app has no Etoile backend or database. The user supplies an Anthropic API key; generation requests are sent directly from the browser to Anthropic. If the user opts to remember the key, it is stored in that browser's local storage.
- **Confidentiality-aware:** users should review Anthropic's data terms and their organization's policies before submitting confidential or regulated material.

## How it's built

A static site with no build step and no Etoile backend:

- `index.html` and `style.css` provide the product site and Studio.
- `app.js` streams responses from the Anthropic Messages API in the browser.
- `prompt.js` contains the system prompt and three output modes.
- `md.js` renders Markdown while escaping model output.
- `sample.js` contains a fully fictional sample Overture.

Run locally with `npx serve .` and open the printed address. Pushes to `main` deploy to Vercel automatically.

Built by [Elizabeth Xu](https://www.elizabeth-xu.com).
