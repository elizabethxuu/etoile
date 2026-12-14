# ✦ Étoile

**Walk into the demo already knowing what they said.**

Étoile turns what a client's executives have said in public (podcasts, interviews, keynotes, earnings calls) and what they're actually buying (RFPs) into an **Overture**: a scene-by-scene demo talk track with a source for every line.

**Try it:** [etoile-transcribe.vercel.app](https://etoile-transcribe.vercel.app). Press **Read the full sample** to see a finished Overture without an API key.

![Étoile demo: the opening section, the said vs. funded grid, and a sample Overture loading in the studio](demo.gif)

## What it does

1. **Reads the room.** Each executive's priorities, pain points, vocabulary and skepticism, each with the exact quote, source and date.
2. **Follows the money.** Must-have RFP requirements, evaluation weights, timeline and named systems, by section number.
3. **Compares what they said with what they fund.** Every theme lands in one square of a 2×2 grid:

   | | Said in public | Not said |
   |---|---|---|
   | **In the RFP** | Lead with it | Cover it and move on |
   | **Not in the RFP** | Plant a seed | Leave it out |

4. **Writes the Overture.** Scenes with the hook, the exact clicks, what to spotlight, the line that lands it, the likely pushback and persona switches, timed to the meeting with about 20% left for questions.

Three modes: **Overture** (the full talk track), **Brief me** (who's in the room and the receipts, in under 200 words) and **What's coming?** (what they're likely to buy next).

## Principles

- **Never invents a quote.** Anything without a source is marked *(no receipt — inferred)*.
- **Uses the client's vocabulary,** not the vendor's.
- **Bring your own key.** Requests go straight from your browser to the Anthropic API. There's no server and nothing is stored, except your key on your own device if you choose.

## How it's built

A static site with no build step and no backend:

- `prompt.js` holds Étoile's instructions and the three modes
- `app.js` streams the response from the Anthropic Messages API in the browser
- `md.js` is a small Markdown renderer that escapes all model output before formatting
- `sample.js` is a fully fictional client used for the sample Overture

Run it locally with `npx serve .` and open the printed address. Pushes to `main` deploy to Vercel automatically.

Built by [Elizabeth Xu](https://www.elizabeth-xu.com) with Claude. MIT licensed.
