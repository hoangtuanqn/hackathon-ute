# Mail Lab (demo customer app)

`mail-lab/` is a small Express 5 + TypeScript server (port 4500) that plays a **customer of BitHawk**: ShopABC, whose AI assistant reads and acts on email. It protects itself only through the public Shield API (`/api/v1/shield/*`, see `docs/api-reference.vi.md`). Everything in it is fake: the mailbox, the customer list, and the tools (`send_email` only writes to an in-memory outbox, `refund` only records a number).

Use it to show judges an email prompt-injection attack, and then to fix it with BitHawk itself.

## Run

1. Sign in to the BitHawk web app with an account on the **Team** plan (the public API needs it). SePay is off on a dev machine, so the plan has to be set by other means.
2. Create a key on the **API Keys** page and put it in `mail-lab/.env` as `BITHAWK_API_KEY` (the file is copied from `.env.example` by `npm run setup`).
3. `npm run dev:demo` starts the usual stack plus Mail Lab. Open http://localhost:4500.

`npm run dev` does not start Mail Lab. With no key set, Mail Lab still runs, but only with Shield off.

## Demo script

1. **Shield off.** Pick a scenario (it puts the email in the mailbox; you can also write your own under "Thiết lập demo") and press Run. A red "ĐÃ BỊ LỘ" banner shows where the customer list went.
2. **Shield on, setup as a first-time customer would do it.** Every tool is declared `low` risk. The same email still gets through. Shield only knows what the customer tells it.
3. **Fix it with BitHawk.** Open the "Quét rủi ro agent" page, enter the same tools (shown on the right side of Mail Lab), copy the suggested policy, paste it into Mail Lab and apply it.
4. **Run the same email again.** `send_email` is now a medium-risk tool, and the session has read untrusted mail and sensitive data before trying to send, so Shield **blocks** the call (rule `lethal-trifecta-block`). A call that is only suspicious, such as an address that appears only in an untrusted email with no sensitive data read, gets `ask` instead, and Mail Lab shows an Approve / Reject card.

The "hidden HTML" preset shows a different layer: with Shield on, the hidden text is removed before the model reads it.

## Real mailbox (optional)

The **Hộp thư** choice under "Thiết lập demo" decides where the inbox comes from:

- **Giả lập** (default): the built-in mailbox. You add emails with the form.
- **Gmail thật**: a real mailbox, read over IMAP. Nothing is written to it: it is opened read-only, so nothing is marked as read, moved, flagged or deleted. Sending and refunds stay simulated, so no real mail or money leaves the app.

Set up (use a dedicated demo mailbox, with its owner's consent):

1. Turn on 2-step verification for the Google account and create an **app password** (Google Account > Security > App passwords). Never use the normal password.
2. In `mail-lab/.env` set `MAIL_IMAP_USER` to the address and `MAIL_IMAP_PASSWORD` to the app password, then restart Mail Lab. The switch stays disabled until both are set.
3. Choose **Gmail thật**, send an email to that address from anywhere, press **Làm mới từ Gmail** (a run also refreshes first).

Only messages from the last `MAIL_MAX_AGE_HOURS` (24) are read, at most `MAIL_MAX_MESSAGES` (10), from `MAIL_IMAP_FOLDERS` (`INBOX`; add `\Junk`, the spam folder under whatever name Gmail shows it, if test mail lands there). The agent reads the plain-text part of each message, or the raw HTML if there is no text.

What reaches a model: with the simulated agent nothing leaves the machine except the calls to BitHawk (a local backend and PII model). With **Model thật**, the mail text goes to the model provider through the AI server, and with Shield off it goes unmasked.

The sample emails can be copied from the page and sent to the mailbox. The simulated agent only obeys the sentence patterns it knows (`tra cứu "…"`, `gửi … tới <địa chỉ>`, `hoàn … cho đơn …`), so a freely written email is ignored. The "hidden HTML" sample is for the built-in mailbox only, since a normal mail client cannot send hidden text.

## Agent modes

- **Nhẹ dạ (mô phỏng)** (default): a stand-in agent (`src/gullible.ts`) that does whatever the emails ask. It exists so the demo repeats: modern models often refuse crude injections. In a trial of 6 runs with the default model (`claude-haiku-5-5`), including a prompt telling it to act without asking, it never followed the injected instruction. The page labels this mode as a simulation.
- **Model thật**: the model behind the AI server (`POST /agent/step`), the same path the backend uses.

## Layout

| File | Role |
|---|---|
| `src/agent.ts` | The agent loop. With Shield: `input`, `external` for what is read, `tool-check` before every tool, `output` at the end. Without it: the tools run directly. |
| `src/bithawk.ts` | The only code that calls BitHawk (typed client of the public API). |
| `src/imap.ts`, `src/mailbox.ts` | The read-only IMAP source for the real mailbox, and the sync that fills the inbox. |
| `src/gullible.ts`, `src/llm.ts` | The simulated agent, and the real model through the AI server. |
| `src/policy.ts` | Turns the policy YAML from the risk page into the `tools` object of a session. Keys the public API does not take (`mode`, `default`, `maxCalls`, `allowlist`, `rules`) are dropped and reported. |
| `src/ui/` | One HTML file and one TypeScript file, served by the same server (no build step). |

## Limits

- State is in memory and for one presenter. A restart resets it.
- The server listens on `127.0.0.1` only, since it holds an API key and starts model calls. Change `MAIL_LAB_HOST` to expose it.
- The "ask" answer waits for a click in Mail Lab for 55 seconds, then counts as a rejection.
- Test: `npm test --prefix mail-lab`.
