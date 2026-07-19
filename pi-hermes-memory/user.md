
§
User is building a Pi agent management dashboard (agent_command_gui) that manages LOCAL Pi instances directly via the Pi CLI. User explicitly rejects any bob_26 integration for this project — "THIS IS A PROJECT FOR MANAGING PI NOT BOB!!!!" This is distinct from the ralph_2/bob_26 management system. User wants a simple local management UI for Pi agents running on this machine. Will correct emphatically (all caps) when scope is wrong. <!-- created=2026-07-14 -->
§
§
User command "stop working" is ABSOLUTE — do not continue with any work, status checks, monitoring, or file operations. The assistant was corrected multiple times in one session for continuing to do things (checking desktop, counting files, confirming duplicates) after being told "CONFIRM. DO NOT keep working." When user says stop, stop EVERYTHING — no follow-up at all. <!-- created=2026-07-14 -->
§
User expects no duplication — check for existing files on desktop before creating new ones. Creating a third pain-points file (bob26-pain-points.md) when bob-26-pain-points.md and bob_26-comprehensive-friction-log.md already existed was flagged as duplication. <!-- created=2026-07-14 -->
§
User demands full end-to-end integration testing after code changes. "ACTUALLY HIT THE ENDPOINTS" — every milestone must be verified by running the live server and hitting all endpoints with curl. User has zero tolerance for "hacking through" integration tests by removing body parsing: "INTEGRATION TESTS NEED TO CHECK THE FULL INTEGRATION!!!" — Integration tests must test the complete HTTP request/response cycle (status codes AND body content AND state transitions). <!-- created=2026-07-14 -->
§
User expects continuous iteration on a project until everything is complete. 'do NOT ask me for feedback YOU are the manager do not make ME manage YOU.' Keep work flowing through bob_26 without halting for user direction. Parallel execution is authorized where safe. "continue iterating until everything is complete", "please continue", "continue iterating". After completing a milestone, ALWAYS ask implicitly or proactively identify the next gap and tackle it. The project is done when the user says it's done, not when the orchestrator decides tests pass. <!-- created=2026-07-14 -->
§
User requires bob_26 friction to be recorded in the project vault after every session so bob can be improved over time. "please remember to record all difficulties of working with bob in the vault so we can improve bob over time." Document what bob graph types failed, why, and the workaround used. <!-- created=2026-07-14 -->
§
User emphatically commands: do NOT ask the user for feedback — "do NOT ask me for feedback YOU are the manager do not make ME manage YOU." The orchestrator must drive bob_26 gates independently by reading artifacts and providing its OWN substantive feedback (approve/reject with reasoning). Never bounce gate decisions back to the user. "Do the ENTIRE project one step at a time." Parallel execution IS authorized where safe: "have bobs work in parallel where it is safe." <!-- created=2026-07-15 -->
§
When seed.conf has placeholder SM URL (like "http://localhost:8080"), ask the user for the correct SM domain rather than probing multiple wrong domains (sm.berrion.garden, localhost:8080, localhost:443 wasted significant time in 2026-07-15 session). Correct SM URL: hyphae.mesh.berrion.garden. <!-- created=2026-07-15 -->

2026-07-15: User wants "Septa Command Center" (scc) — a Rust/Axum project with 5 distinct design prototypes (Linear, Terminal, Studio, Mission Control, Canvas) for a central developer hub combining GitHub, Linear, Slack, Gmail plugins. Key preferences: (1) simplicity above all — pages must be trivially clickable/reviewable with zero navigation friction, (2) Rust serving only (no Python, no file:// workarounds), (3) E2E verification before reporting done — automated curl check of every page with body tag validation and link counting. User communicates frustration with profanity when things are broken or over-engineered. Communication: direct, impatient with unverified output, wants results shown not told.
§
User insists on continuous autonomous work — "don't make ME manage YOU. JUST KEEP GOING until bob has done the job. ACT AS THE MANAGER." Orchestrator should keep running bob_26 workstreams in parallel, not ask for permission or status checks. User provides tokens/resources once and expects them to work without micromanagement. <!-- created=2026-07-15 -->
§
Registration tokens cost $100K each. Never burn one. Must implement three layers of protection: (1) skip registration if JWT exists, (2) read-then-merge identity.json (never overwrite), (3) persist JWT immediately. If a token is burned, the user will NOT provide another. <!-- created=2026-07-15 -->
