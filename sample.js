// A fully fictional sample. Every company, person, quote and RFP below is invented.
export const SAMPLE_INPUTS = {
  client: "Meridian Health (fictional)",
  meeting: "Finalist demo",
  date: "2027-01-12",
  transcripts: `Dana Okafor, CIO, Meridian Health — "The Operating Room" podcast, Ep. 112, Oct 2026

[04:12] Our frontline teams are drowning in clicks. A nurse navigator opens eleven screens to answer one question from a patient. That's not care, that's archaeology.
[09:40] I'm not interested in AI that writes poetry. I want AI that gives a care coordinator back an hour a day. If it can't show me the hour, I don't care.
[15:05] We spent two years consolidating onto one patient record. I will not buy another silo. Anything new has to live where my people already work.
[21:30] Long term, I think the front door is the phone. Most of our no-shows start with a voicemail nobody returned.

Marcus Bell, CFO, Meridian Health — Q3 2026 earnings call, Nov 2026

We're targeting a fifteen percent reduction in avoidable no-shows next fiscal year. Every empty slot is revenue we already paid to staff.
We'll fund what pays back inside eighteen months.`,
  rfp: `Meridian Health RFP #MH-2026-14 — Patient Access & Care Coordination Platform

§2.1 Unified console: care coordinators must view patient history, open cases and upcoming appointments in a single workspace.
§2.4 Integration with the existing Epic EHR via HL7/FHIR, with no duplicate patient record.
§3.2 AI-generated case summaries, with human review before saving.
§3.5 Automated appointment reminders via SMS and email.
§4.1 Role-based access controls and audit logging (HIPAA).
§6 Evaluation: functional fit 40%, integration 25%, total cost of ownership 20%, implementation timeline 15%.
§7 Go-live within 9 months of award.`,
  flow: `Product: Lumen Service Cloud (fictional)
Screens: Coordinator Console (home), Patient 360, Case with AI Summary, Outreach Studio (SMS/email), Ops Dashboard (no-show trends), Admin > Audit Log
Personas: Priya, Care Coordinator (internal app, Window 1); Jordan, Patient Access Ops Director (internal app, Window 2); Maria, patient (patient portal, incognito Window 3)`,
  context: `45-minute finalist demo. In the room: Dana Okafor (CIO), Marcus Bell (CFO), Lena Ruiz (Director of Patient Access, no public statements). Goal: make the final two and get a pilot scoped.`,
};

export const SAMPLE_OUTPUT = `# Overture: Meridian Health · Finalist demo · Jan 12, 2027

*Fictional sample. Every company, person and quote is invented.*

## The Room
- **Dana Okafor, CIO.** Wants fewer clicks and no new silos. Win her by doing the whole job on one screen, inside the record she already owns.
- **Marcus Bell, CFO.** Wants avoidable no-shows down 15% and payback inside 18 months. Win him with a number, not a feature.
- **Lena Ruiz, Director of Patient Access.** No public statements. She runs the coordinators, so win her by making Priya's day visibly easier, and ask her what breaks today.

## Receipts
| Theme | Exec quote (source, date) | RFP reference | Verdict |
|---|---|---|---|
| One workspace | "A nurse navigator opens eleven screens to answer one question" (Okafor, The Operating Room Ep. 112, Oct 2026, 04:12) | §2.1 | Said it & funded it |
| Time back for coordinators | "gives a care coordinator back an hour a day" (Okafor, 09:40) | §3.2 | Said it & funded it |
| No new silo | "I will not buy another silo." (Okafor, 15:05) | §2.4 | Said it & funded it |
| Fewer no-shows | "a fifteen percent reduction in avoidable no-shows" (Bell, Q3 earnings call, Nov 2026) | §3.5 | Said it & funded it |
| The phone as front door | "the front door is the phone" (Okafor, 21:30) | None; §3.5 covers SMS and email only | Said it, not funded yet |
| Audit and access controls | *(no receipt — inferred)* | §4.1 | Funded it, never said it |

## The Arc
We start with eleven screens collapsing into one, give Priya her hour back, prove it all lives in Epic, then turn that hour into filled appointments. The finale is the CFO's own number on the dashboard.

## Pre-flight
- [ ] Window 1: Priya (Care Coordinator) logged in to the Coordinator Console
- [ ] Window 2: Jordan (Ops Director) logged in, with Admin and the Audit Log permission already assigned
- [ ] Window 3, incognito: Maria (patient) signed in to the patient portal, with the reminder text ready to open
- [ ] Demo patient reset: one open case, an unsent summary, and an appointment for tomorrow
- [ ] Ops Dashboard target line set to 15% and the "avoidable" filter saved

## Scenes

### Scene 1 · One question, one screen · Persona: Priya, Care Coordinator · ~8 min
- 🎯 **Hook:** "Dana, you said a nurse navigator opens eleven screens to answer one question. Let's answer one in a single screen."
- 🖱️ **Click:** Coordinator Console → search the patient → Patient 360. Pause with history, open cases and the next appointment all in view.
- 👀 **Spotlight:** The three panels §2.1 asks for, side by side, with no tab switching.
- 💬 **Land it:** "That's §2.1 done, and Priya never left her workspace."
- ⚠️ **Expect pushback:** "Is this pulling live from Epic or a copy?" Answer: "Live, and I'll show you exactly where in Scene 3."

### Scene 2 · The hour back · Persona: Priya, Care Coordinator · ~9 min
- 🎯 **Hook:** "You said you're not interested in AI that writes poetry. So here's AI that writes a case summary Priya would otherwise type."
- 🖱️ **Click:** Patient 360 → open case → AI Summary → edit one line → Save. Pause on the review step before saving.
- 👀 **Spotlight:** The human-review step required by §3.2, and the time stamp showing how long the summary took.
- 💬 **Land it:** "About six minutes saved per case, times ten cases is the hour you asked for." *(Use the client's own case volume if Lena shares it.)*
- ⚠️ **Expect pushback:** "What if the summary is wrong?" Answer: "Nothing saves without Priya's review, and every edit is logged."

🔄 **Persona switch:** Priya → Jordan · Where: Window 2 · Off screen · "Dana's next question is always whether we just built her another island, so let's check."

### Scene 3 · The whole patient · Persona: Jordan, Ops Director · ~6 min
- 🎯 **Hook:** "Dana, you've built one record for every patient. Let's make it the place your teams love to work."
- 🖱️ **Click:** Patient 360 → record source badge (Epic, FHIR) → Admin → Audit Log → filter to today's summary edit.
- 👀 **Spotlight:** The Epic source badge, then the audit entry for Priya's edit from Scene 2.
- 💬 **Land it:** "§2.4 and §4.1 in one minute: live from Epic, and every action is traceable."
- ⚠️ **Expect pushback:** "How long does the Epic integration take?" Answer: give the honest implementation range and tie it to the §7 nine-month go-live.
- 🎬 **Backstage:** On screen. Jordan already has the Audit Log permission from Pre-flight, so go straight to Admin. Don't open Setup or edit permissions live.

### Scene 4 · Filling the empty slots · Persona: Jordan, Ops Director · ~7 min
- 🎯 **Hook:** "Marcus, you said every empty slot is revenue you already paid to staff."
- 🖱️ **Click:** Outreach Studio → reminder journey → show the SMS and email steps → open a patient's reply landing back in Priya's console.
- 👀 **Spotlight:** A reply showing up as a task where coordinators already work, not in a separate inbox.
- 💬 **Land it:** "That's §3.5, and it closes the loop in the same workspace Dana asked for."
- ⚠️ **Expect pushback:** "What about patients who only call?" Answer: plant the seed (see Backstage Notes) and don't overpromise.
- 🎬 **Backstage:** Off screen. Stop share → Window 3 (incognito, Maria in the patient portal) → open the reminder link and tap "Confirm" → reshare Window 1 to show her reply arriving in Priya's console.

### Scene 5 · The number · Persona: Jordan, Ops Director · ~6 min
- 🎯 **Hook:** "Marcus set the target at fifteen percent. Here's how you'd watch it."
- 🖱️ **Click:** Ops Dashboard → no-show trend → filter to "avoidable" → pause on the target line at 15%.
- 👀 **Spotlight:** Their own target drawn on the chart.
- 💬 **Land it:** "This is the screen you'd bring to the board."
- ⚠️ **Expect pushback:** "What's the payback?" Answer: walk through the 18-month payback math using their volumes, and offer to model it together.

## Finale
"Eleven screens became one, Priya got her hour back, and the no-show number has a home. Let's scope a 90-day pilot with Lena's team and measure the hour together."

**Ask for:** a pilot scoping session with Lena Ruiz and one care coordinator next week.

Timing: 36 minutes of scenes, leaving 9 minutes (20%) for questions.

## Backstage Notes
- **Risks:** Don't quote a time-saved figure you can't defend. Confirm the Epic sandbox is live before the meeting.
- **Seeds to plant:** Dana's "the front door is the phone" has no RFP line yet. Mention voice and voicemail follow-up lightly as phase two.
- **Questions to ask them:**
  1. Lena, which question takes your coordinators the most screens today?
  2. What share of no-shows start with an unreturned voicemail?
  3. How will you measure the hour a day, and who signs off on it?`;
