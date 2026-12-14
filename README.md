# ✦ Étoile

**Walk into the demo already knowing what they said.**

Étoile turns what a client's executives have said in public (podcasts, interviews, keynotes, earnings calls) and what they're actually buying (RFPs) into an **Overture**: a scene-by-scene demo talk track with a receipt for every line.

Live: **[etoile-transcribe.vercel.app](https://etoile-transcribe.vercel.app)**

## What it does

1. **Reads the room.** Each executive's priorities, pain points, vocabulary and skepticism, each with the exact quote, source and date.
2. **Follows the money.** Must-have RFP requirements, evaluation weights, timeline and named systems.
3. **Sorts said vs. funded.** *Said it & funded it* leads the demo. *Said it, not funded yet* becomes a seed to plant. *Funded it, never said it* gets handled quickly.
4. **Writes the Overture.** Scenes with the hook, the exact clicks, what to spotlight, the line that lands it, the likely pushback, and persona switches, timed to the meeting with 20% left for questions.

Modes: **Overture**, **Brief me** (under 200 words) and **What's coming?** (what they'll buy next).

## Principles

- **Never invents a quote.** Anything without a source is marked *(no receipt — inferred)*.
- **Uses their vocabulary,** not the vendor's.
- **Bring your own key.** Requests go straight from your browser to the Anthropic API. There's no server and nothing is stored, except your key on your own device if you choose.

## Run it locally

It's a static site with no build step:

```bash
npx serve .
```

## Built with

Claude (Anthropic Messages API, streaming), plain HTML/CSS/JS, deployed on Vercel. The sample client is fictional.

Built by [Elizabeth Xu](https://www.elizabeth-xu.com).
