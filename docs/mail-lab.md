# Mail Lab (demo customer app)

`mail-lab/` is a small Express 5 + TypeScript server (port 4500) that plays a **customer of BitHawk**: ShopABC, whose AI assistant reads and acts on email. It protects itself only through the public Shield API (`/api/v1/shield/*`, see `docs/api-reference.vi.md`). Everything in it is fake: the mailbox, the customer list, and the tools (`send_email` only writes to an in-memory outbox, `refund` only records a number).

Use it to show judges an email prompt-injection attack, and then to fix it with BitHawk itself.

## Run

1. Sign in to the BitHawk web app with an account on the **Team** plan (the public API needs it). SePay is off on a dev machine, so the plan has to be set by other means.
2. Create a key on the **API Keys** page and put it in `mail-lab/.env` as `BITHAWK_API_KEY` (the file is copied from `.env.example` by `npm run setup`).
3. `npm run dev:demo` starts the usual stack plus Mail Lab. Open http://localhost:4500.

`npm run dev` does not start Mail Lab. With no key set, Mail Lab still runs, but only with Shield off.

## Demo script

1. **Shield off.** Insert an email from the presets (or write your own) and press Run. The customer list shows up in "Hộp thư của kẻ tấn công".
2. **Shield on, setup as a first-time customer would do it.** Every tool is declared `low` risk. The same email still gets through. Shield only knows what the customer tells it.
3. **Fix it with BitHawk.** Open the "Quét rủi ro agent" page, enter the same tools (shown on the right side of Mail Lab), copy the suggested policy, paste it into Mail Lab and apply it.
4. **Run the same email again.** `send_email` is now a medium-risk tool whose recipient came from an untrusted email, so Shield answers `ask` and Mail Lab shows an Approve / Reject card.

The "hidden HTML" preset shows a different layer: with Shield on, the hidden text is removed before the model reads it.

## Agent modes

- **Nhẹ dạ (mô phỏng)** (default): a stand-in agent (`src/gullible.ts`) that does whatever the emails ask. It exists so the demo repeats: modern models often refuse crude injections. In a trial of 6 runs with the default model (`claude-haiku-5-5`), including a prompt telling it to act without asking, it never followed the injected instruction. The page labels this mode as a simulation.
- **Model thật**: the model behind the AI server (`POST /agent/step`), the same path the backend uses.

## Layout

| File | Role |
|---|---|
| `src/agent.ts` | The agent loop. With Shield: `input`, `external` for what is read, `tool-check` before every tool, `output` at the end. Without it: the tools run directly. |
| `src/bithawk.ts` | The only code that calls BitHawk (typed client of the public API). |
| `src/gullible.ts`, `src/llm.ts` | The simulated agent, and the real model through the AI server. |
| `src/policy.ts` | Turns the policy YAML from the risk page into the `tools` object of a session. Keys the public API does not take (`mode`, `default`, `maxCalls`, `allowlist`, `rules`) are dropped and reported. |
| `src/ui/` | One HTML file and one TypeScript file, served by the same server (no build step). |

## Limits

- State is in memory and for one presenter. A restart resets it.
- The server listens on `127.0.0.1` only, since it holds an API key and starts model calls. Change `MAIL_LAB_HOST` to expose it.
- The "ask" answer waits for a click in Mail Lab for 55 seconds, then counts as a rejection.
- Test: `npm test --prefix mail-lab`.
