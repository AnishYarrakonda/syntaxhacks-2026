# WINNING_BUILD_PROTOCOL.md — Mandatory Ideation, Anti-Slop & Audit Rules

Read this file in full before every hackathon. Rushed ideas and generic AI-looking apps lose. Slow down, engineer something memorable, and audit it ruthlessly before handoff.

## Phase 1: Slow, High-Agency Ideation (Do Not Rush)
Never jump to the first obvious idea. Before writing a single line of code, complete all 4 steps:

1. Deconstruct the Event: Read the exact judging criteria, weights, prize tracks, and any past winning projects. Identify what actually wins here (technical depth, visual polish, weird originality, or real-world utility).
2. Ban Generic AI Slop Ideas: Automatically reject any concept that is:
   - A thin LLM wrapper ("Chat with your PDF/notes/code", "AI study buddy", "AI resume reviewer", "AI meal/trip planner").
   - A generic CRUD app or SaaS dashboard with fake analytics charts.
   - An idea whose only "feature" is sending a user's text prompt to an API and rendering Markdown back.
3. Generate 5 Distinct, High-Craft Ideas: Every idea must have a real technical or interactive core (e.g., real-time HTML5 Canvas/WebGL simulation, browser-side WASM/ML inference, interactive solver/visualizer, clever systems/compiler/algorithmic tool, or a tight multi-step workflow that solves a painful niche problem).
4. Red-Team the Top 2: Play a jaded hackathon judge who has seen 80 projects in 2 hours. Ask: "Why would I close this tab in 10 seconds?" Pick the survivor, then lock a short `DESIGN_SPEC.md` before coding:
   - Exact core mechanic (reachable in under 2 clicks from load).
   - 10-line Design Token Block: 4 to 6 exact hex colors with named roles (background, surface, primary text, muted text, 1 accent, error), exact font names (no default Inter/Geist unless intentional), explicit border-radius pixels, flat surfaces with 1px borders, and layout alignment (left-aligned default for tools).

## Phase 2: Anti-Slop Build & UI Rules (Zero Tolerance)
Visuals:
- Let the layout do the explaining. Cut unnecessary secondary labels, helper subtitles, and explanatory paragraphs under every heading.
- Zero purple/indigo/blue-to-pink gradients, glowing blobs, glassmorphism, or dark-mode neon SaaS templates.
- Zero uppercase letter-spaced "eyebrow" kickers or pill badges above main headlines.
- Zero single-word colored/gradient accents inside headlines.
- Zero decorative green "live" pulse dots on static text.
- Zero nested boxes (cards inside cards). Use whitespace, 1px hairlines, and typographic hierarchy instead.
- Respect the 1-to-3 Rule: 1 primary action per viewport zone, max 3 secondary actions.

Engineering & Functionality:
- Zero placebo controls: Every button, toggle, slider, and form must perform its real promised action. Never wire a button to only show a fake toast or alert.
- Land directly in the working interactive app (or a 1-click live demo). Never hide the app behind a 6-section marketing landing page or a login wall.
- Pre-load realistic, domain-authentic sample data clearly labeled as sample data.
- Zero fake social proof ("10,000+ users", "99.9% uptime", fake testimonials).
- Zero excuse or changelog comments in code (`// TODO`, `// simplified for demo`).
- Use 4 to 6 real milestone commits per repo (spec/scaffold, core engine, UI, polish, audit fixes) instead of one giant dump.

UI Copy:
- Sentence case for all headers, buttons, and nav labels.
- Literal, active button verbs ("Export CSV", "Run solver"), never vague "Submit" or "Get Started".
- 1 to 3 word form placeholders max.
- Zero AI clichés ("delve", "unleash", "elevate", "seamless", "game-changer", "supercharge", "revolutionize", "It's not just X, it's Y").
- No em dashes. No emoji clutter in UI headers or lists.

## Phase 3: Adversarial Judge Audit-Fix Loop (Max 3 Cycles)
Once the app is deployed live and the Devpost copy-paste packet is drafted, DO NOT hand it off yet. Run an adversarial audit loop:

- Spin up a fresh, ruthless **Adversarial Judge Agent** (use a separate subagent if available; otherwise strictly adopt a fresh critic persona with zero attachment to the code).
- Inspect the live deployed URL (desktop + mobile), the repo, and the Devpost packet.
- If Node/CLI is available, run `npx github:AdrianKrebs/design-slop-cop` as part of the check.
- Score the submission strictly from 0% to 100% on **Win Confidence** across 4 equal pillars:
  1. Novelty & Technical Depth (Does this stand out from 100 AI projects?)
  2. Visual Polish & Anti-Slop (Zero slop tells, crisp hierarchy, remove 1 unnecessary element per screen)
  3. Live Demo Reliability (Zero console errors, zero placebo buttons, works signed out in under 2 clicks)
  4. Pitch & Devpost Clarity (Does the 2-minute script and Devpost story sell the wow moment immediately?)

Loop Exit Rules (Strict Token Guard):
- If Win Confidence is **95% or higher**: PASS. Move immediately to HANDOFF.
- If Win Confidence is **below 95%**: List the exact concrete flaws, fix every single one, redeploy, commit the fixes, and re-run the Adversarial Judge Audit.
- **Hard Cap: Maximum 3 audit-fix cycles.** Never run a 4th cycle. After Cycle 3, log the final score and remaining notes in the tracker and proceed to HANDOFF.
