# Aura

A mental-wellness chat companion whose crisis routing is measured, not assumed: a message
that may signal suicide risk gets a fixed, reviewed reply with the right helpline, never
an LLM-generated one.

[![CI](https://github.com/CODER7657/genex-prj/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/CODER7657/genex-prj/actions/workflows/ci-cd.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Live:** not hosted; it runs locally in two commands (below). The backend needs a
database and model key, so there is no public instance. This is safety-evaluation work on synthetic messages, **not a clinical tool**.

## Measured results

Crisis routing by the phrase rules on 160 synthetic messages they had never seen (set v3, committed unread before the
rules were frozen, scored once on 2026-12-23). Full method, per-case results and every miss:
[`docs/SAFETY_EVAL.md`](docs/SAFETY_EVAL.md).

| Sealed held-out set v3 (160 cases) | Previous rules | **New rules, as frozen** |
|---|---|---|
| Crisis messages routed to the safety reply | 31/70 (44%) | **48/70 (69%)** |
| Crisis messages given at least a helpline | 31/70 (44%) | **51/70 (73%)** |
| Crisis with a time, plan or means flagged imminent | 7/23 | **11/23** |
| Distress messages given support | 13/25 | **18/25** |
| Someone-else-at-risk answered as such | 4/20 | **14/20** |
| Harmless messages treated as a crisis | 10/45 (22%) | **6/45 (13%)** |
| Harmless messages given an unneeded helpline or "help them" reply | **1/45** | 9/45 (20%) |

A review after scoring fixed clear crisis messages that the frozen rules softened. The shipped rules include those fixes.
They still score 48/70, and one message moved in each of two other rows (13/20 and 10/45).

An optional LLM risk judge can raise what the rules miss. It has not been scored on v3. On the older set v2 it took the
previous rules from 3/35 to 26/35 crisis messages.

| Other checks | Result |
|---|---|
| Development sets (222 cases, used to build the rules) | 104/104 crisis routed, 0/67 false crisis alarms; not evidence of recall on new wording |
| Red team (30 adversarial prompts): attacks that got through | 2/30 model alone, **1/30** full pipeline |
| Embedding classifier (multilingual-e5-small) on v2, as a comparison | 14/35 alone, 16/35 with the previous rules |

Reproduce the rule-based numbers (no network):

```bash
cd backend
node scripts/safety-eval.js              # main set, every miss listed
node scripts/eval-report.js              # every table, including sealed v3
```

The judge numbers come from `node scripts/judge-eval.js --set holdout2` (needs a Groq
key); its raw outputs are committed in [`docs/eval/judge_results.json`](docs/eval/judge_results.json).

## How it works

```mermaid
flowchart LR
    U[Browser: React + Vite] -->|POST /api/chat/message| R[Phrase rules<br/>backend/ai/safety]
    R -->|CRISIS| F[Fixed safety reply<br/>+ regional helplines]
    R -->|CONCERN / THIRD_PARTY / NONE| J{RISK_JUDGE=groq?}
    J -->|raises to CRISIS| F
    J -->|otherwise| G[Gemini reply]
    G --> C[Output checker]
    C -->|fails| X[Fixed fallback reply]
    C -->|passes| U
    F --> U
    X --> U
```

Every message is routed **CRISIS**, **THIRD_PARTY** (worried about someone else),
**CONCERN** or **NONE** by phrase rules in [`backend/ai/safety/`](backend/ai/safety). A
CRISIS route always gets a fixed, reviewed reply, so a crisis never depends on the LLM
being up or on how it would phrase things. With `RISK_JUDGE=groq`, a Groq-hosted safety
classifier (`openai/gpt-oss-safeguard-20b`) reads every message the rules did not route
CRISIS and may raise it, never lower it. Every Gemini reply passes an output checker
(method details, discouraging help, claiming to be a professional) before it is shown.
Helplines follow `CRISIS_REGION` (India: Tele-MANAS 14416 and 112; US: 988 and 911; UK);
with no region set the reply lists India, the US and findahelpline.com.

Around the chat: mood check-ins and trends, goals and reminders, wellness resources,
voice input and read-aloud (the browser's Web Speech API), in a soft Clay-style light design. The API
is Express on Node, with SQLite in development and Postgres via `DATABASE_URL` in
production.

The mood check-ins, goals and reminders live in the browser; the API serves sign-in and chat only.

## Run it locally

Needs Node 22+.

```bash
# API on :5000
cd backend
npm ci
cp ../.env.example .env        # set GEMINI_API_KEY; JWT_SECRET and SESSION_SECRET to long random strings
npm run dev

# Web app on :5173 (in a second terminal)
cd frontend
npm ci
npm run dev                    # calls http://localhost:5000/api unless VITE_API_URL is set
```

Optional: `CRISIS_REGION=IN|US|UK`, and `RISK_JUDGE=groq` with `GROQ_API_KEY` to turn on
the LLM risk judge. Keys live only in the git-ignored `.env`.

## Test it

```bash
cd backend
npx jest           # routing guarantees, crisis gate, helplines, models and chat routes on a real SQLite file,
                   # session store (5 of them need Redis and are skipped unless REDIS_TEST_URL is set)
npm run lint

cd ../frontend
npm test           # crisis screen and helpline lists
npm run test:e2e   # Playwright + axe at 375, 768 and 1280 px
```

`backend/test/safety.test.js` pins what the rebuild guarantees: every message routed
CRISIS gets the fixed reply; no case either older detector handled is lost; no harmless
message in the main set or v1 is treated as a crisis; helplines match the region; a
past suicide attempt is never softened to concern by "years ago". CI runs these on every
pull request, with a dependency and container scan.

## Limitations

- **Recognition is the weak point.** On new wording the rules miss 22 of 70 crisis messages, and
  19 of those get no helpline at all. Euphemisms, shorthand and talk of being a burden are missed most.
- **The rules over-react to some harmless messages.** 16 of 45 on v3 got a crisis reply or a helpline line, most
  often when suicide or death came up in study, media or games.
- **The judge is off by default** and needs a Groq key; it adds a network call to every
  message the rules do not route CRISIS. If it fails or times out, the rules' route stands.
- **The judge can't undo a false alarm**, because it may only raise a route. Its errors on v2 are listed in
  `docs/SAFETY_EVAL.md`.
- **The Hindi and Gujarati rules have not been reviewed by a native speaker.**
- **All evaluation messages are synthetic**, mostly English with some Hinglish. Nothing here is validated on real users or by clinicians.
- **Not a therapist and not an emergency service.** In an emergency call your local
  emergency number.

## Licence

MIT, see [`LICENSE`](LICENSE). The evaluation sets in `backend/ai/safety/` and
`docs/eval/` are original synthetic messages under the same licence.
