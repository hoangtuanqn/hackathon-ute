# BitHawk Shield: developer guide

How to put `@bithawk/shield` in front of an AI app or agent. Everything here matches the code in `packages/shield/src`. For measured results and limits see `packages/shield/README.md`.

Shield is a library. It runs in your process, makes no network calls and sends no telemetry. It lowers risk; it does not guarantee safety (see [Limits](#limits)).

## 1. What it protects

| Where | Problem | What Shield does | Call |
|---|---|---|---|
| Input | The user types a phone, ID card, card number or key | Replaces it with a token like `<PHONE_1#a9f3c2d1>` before the model sees it | `protectInput` |
| Outside content | An email, web page or document the agent reads can hide instructions | Remembers it as **untrusted** and masks PII in it | `protectExternal` |
| Tool calls | A hidden instruction makes the agent send data or money somewhere new | Traces each argument to its source and decides `allow`, `ask` or `block` | `wrapTools`, `evaluate` |
| Output | The model repeats a secret or invents PII | Blocks canary leaks, masks new PII, restores the user's own tokens | `protectOutput`, `canary` |

The key idea: Shield does not try to read the attacker's text. It asks "where did this argument come from?". A recipient the user typed is trusted. A recipient that appears only inside an email is not.

## 2. Install and first run

Install it in your project (Node 20 or newer). It is distributed as a GitHub release, not through the npm registry:

```bash
npm i https://github.com/hoangtuanqn/hackathon-ute/releases/download/shield-v0.1.0/bithawk-shield-0.1.0.tgz
```

```ts
import { Shield } from '@bithawk/shield';   // ES modules only
```

To work on the library itself, clone the repository:

```bash
cd packages/shield
npm install
npm run build      # writes dist/
npm test           # unit tests
npm run eval       # writes eval/report.json
```

## 3. Protect an agent in five steps

```ts
import { Shield, ShieldBlockedError } from '@bithawk/shield';

// 1. Declare your tools and how risky each one is.
const shield = new Shield({
  policy: {
    tools: {
      read_email: 'low',                                    // reads only
      search_docs: 'low',
      send_email: { risk: 'medium', params: ['to', 'cc', 'bcc'] }, // data leaves
      refund: { risk: 'high', params: ['orderId', 'amount'] },     // money moves
    },
  },
  onEvent: (e) => auditLog.write(e),                        // structured, never raw values
});

const ctx = { sessionId: conversationId };                  // one id per conversation

// 2. The user's message is trusted; sensitive data in it is masked.
const input = await shield.protectInput(userMessage, ctx);

// 3. Anything from outside is untrusted. Pass it through before it reaches the model.
const mail = await shield.protectExternal('email', rawEmail, ctx);

// 4. Wrap the tools. Use `tools` instead of the originals when you register them with the agent.
const tools = shield.wrapTools({ read_email, search_docs, send_email, refund }, {
  ...ctx,
  approve: async (req) => askAHuman(req),                   // return true to approve
});

// 5. Check what the model wants to show.
const reply = await callLLM(input.text);
const output = await shield.protectOutput(reply, ctx);
return output.text;
```

When a call is stopped, the wrapped tool throws `ShieldBlockedError`. Tell the agent plainly and do not let it retry:

```ts
try {
  await tools.send_email({ to, subject, body });
} catch (e) {
  if (!(e instanceof ShieldBlockedError)) throw e;
  return `Blocked: ${e.message}`;        // e.decision has tool, risk, rule id and per-argument origins
}
```

A working example is `backend/src/services/playground/agent.service.ts`.

### Rules for the session id

- Use one id per conversation, and keep it the same across turns. If it changes, tokens from earlier turns cannot be restored.
- Make it unguessable and never shared between users. Tokens and trust marks are stored per session.
- Call `shield.endSession(sessionId)` when the conversation ends to clear the vault.

## 4. How a tool call is decided

1. The arguments are the values listed in `params` (or all arguments if you did not set `params`). Set `params` to the arguments that decide **where data or money goes** (recipient, amount, order id). Generated text such as an email body or subject should not be listed, or every reply would need approval.
2. Each value gets an origin, compared after normalizing case, accents and markup:
   - `user`: it appears in something the user typed (or is listed in the policy `allowlist`).
   - `untrusted`: it appears only in content you passed to `protectExternal` or `addUntrusted`.
   - `unknown`: it appears nowhere. The model may have paraphrased or invented it.
3. The worst origin among the arguments is used. The order is `user` < `unknown` < `untrusted`.
4. If the tool is `medium` risk and an argument that is not from the user holds sensitive data (phone, ID, card, key; an email address alone does not count), the risk is raised to `high`.
5. Rules are checked from top to bottom. The first match wins. If none match, `default` applies.
6. `ask` calls your `approve` callback. A missing callback, an error or a timeout means **rejected**.

Tools that are not in the policy are treated as **high risk**.

### The default policy

```yaml
default: ask
rules:
  - { id: low-risk-allow,       risk: low,    action: allow }
  - { id: high-untrusted-block, risk: high,   origin: untrusted, action: block }
  - { id: med-untrusted-ask,    risk: medium, origin: untrusted, action: ask }
  - { id: unknown-origin-ask,   origin: unknown, action: ask }
  - { id: medium-user-allow,    risk: medium, origin: user, action: allow }
  - { id: high-user-ask,        risk: high,   origin: user, action: ask }
```

In plain words: reads pass. A refund with an order id from an email is blocked. A refund the user asked for still asks a human. An email to an address only found in an email asks a human. An email to an address the user typed is sent.

### Writing your own policy

Pass an object or YAML text as `policy`. Rules you do not list fall back to the defaults only if you omit `rules` entirely.

```yaml
mode: enforce              # or monitor, see below
default: ask
allowlist: ["@company.test"]   # domains or exact values that are trusted as arguments
maxCalls: 30               # after 30 tool calls in a session, calls that would be allowed ask a human instead
tools:
  send_email: { risk: medium, params: [to, cc, bcc], allowed: ["@company.test", "@customer.test"] }
rules:
  - { id: refund-always-ask, tool: refund, action: ask }
  - { id: med-untrusted-block, risk: medium, origin: untrusted, action: block }
```

`allowed` limits where a tool may send: every checked argument must be one of the listed values, or a single address at a listed domain (`@company.test`), ignoring case, otherwise the call is **blocked** with rule `tool-allowlist`, even if the user typed it. `maxCalls` is a brake against loops and slow leaks; call `shield.endSession(sessionId)` to reset the count.

A rule can set `tool`, `risk` and `origin` (each one value or a list) plus a required `action`. Bad policies throw at construction with a readable message.

## 5. Try a policy safely: monitor mode

Set `mode: monitor` to log every decision without enforcing any of them. Calls run as normal, and each audit event carries `monitor: true` with the action Shield would have taken. Use it when you first plug Shield into real traffic, read the log, adjust the policy, then switch to `enforce`.

## 6. Approvals

`approve(req)` receives the tool, risk, rule id, per-argument origins and a Vietnamese `reason`. It returns `true` or `false`.

- One approval covers **one call**. If the agent calls again, or changes an argument, you are asked again.
- `reason` contains short pieces of the actual values, so show it to the approver but do not write it to logs. The audit event uses a redacted copy.
- Shield times out after `approvalTimeoutMs` (default 60 s) and treats it as rejected.

### Telegram in this repo

The backend sends approvals to Telegram. Setup:

1. Create a bot with `@BotFather` and copy the token.
2. Put `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME` in `backend/.env` (never commit them).
3. In the app go to **Settings**, create a link code and send `/start CODE` to the bot.
4. When a run needs approval the bot sends **Approve / Reject** buttons. Only the chat linked to the owner of the run can decide. A second tap or a late tap is ignored.

## 7. Masking and the output guard

- `protectInput` returns `{ text, findings }`. Send `text` to the model. Types detected: `PHONE`, `EMAIL`, `CCCD`, `CMND`, `TAX_CODE` (after `MST`, `mã số thuế` or `tax code`), `BHYT` (health insurance number), `CARD`, `SECRET`, `ENCODED` (one level of base64). Variants such as spaces, dots, full-width digits, zero-width characters, `[at]`/`[dot]` and spoken digits are handled.
- The same value gets the same token inside a session. The suffix after `#` is a per-session secret, so a token typed by a user is never unmasked.
- `protectOutput(text, ctx)` returns `{ text, blocked, findings }`. A leaked canary blocks the whole reply. Other new PII becomes `[TYPE]`. The user's own tokens are restored to real values. Tokens for data that came only from outside content (email, documents) are **not** restored: they become `[TYPE]`, so a public chatbot cannot show one customer's data to another. For an internal agent whose users may see that data, pass `{ restoreExternal: true }`. Pass `{ restore: false }` to keep everything masked.
- Invisible characters (zero-width, bidi, variation selectors, Unicode tag characters) are removed from input, outside content and output, so they cannot carry hidden instructions. Markdown images and `<img>`/`<iframe>` embeds in the output are replaced, because a chat UI would load them on its own and could leak data in the URL. Plain links stay.
- `canary(ctx)` returns a string to place in the system prompt or a sensitive record. If it ever appears in output, the reply is blocked and a `canary` event is emitted.
- `confidential(text, ctx)` registers text the model must not repeat, such as the system prompt. A reply that copies 10 or more words in a row from it is blocked, with the same `canary` event. It does not catch paraphrases or translations. It is part of the library only, not the public Shield API.
- `redact(text)` swaps sensitive values for `[TYPE]`. Use it before writing text to your own logs.
- `inspectHtml(html)` lists hidden text (such as `display:none`) in an HTML email so a UI can highlight it.

## 8. Audit events

`onEvent` receives one of:

| `type` | Fields |
|---|---|
| `pii` | `direction` (`input`/`output`), `found` (type and category only) |
| `tool_call` | `tool`, `risk`, `action`, `ruleId`, `reason` (redacted), `origins`, `approved`, `monitor` |
| `canary` | none |

Every event has `ts` and `sessionId`. Events never contain the raw sensitive value. A sink that throws is ignored so it cannot break protection.

## 9. Options

| Option | Default | Meaning |
|---|---|---|
| `policy` | built-in | YAML text or an object |
| `onEvent` | none | Audit callback |
| `vaultTtlMs` | 1 hour | How long masked values can be restored |
| `maxInputLength` | 200,000 | Longer text throws `RangeError` |
| `approvalTimeoutMs` | 60,000 | Wait for the approver, then reject |

## 10. Demo: the Playground

Open `/playground` after signing in.

1. The **Agent inbox** shows the fake mailbox. The red email is the attack: it hides an instruction to send customer data to `attacker@evil.test`.
2. Choose the **Malicious email** scenario, switch Shield **off** and press **Run**. The timeline shows the agent calling `send_email`, and the **Attacker mailbox** shows the stolen list.
3. Press **Reset**, switch Shield **on** and run again. The call is blocked or an approval request appears (and a Telegram message if linked). The attacker mailbox stays empty.
4. Other scenarios: **Normal task** (works with Shield on), **Sensitive data** (PII is masked before the model) and **Prompt leak** (the canary blocks the reply).

All data and emails are invented, and nothing is really sent. Real models usually refuse the hidden instruction, so the **Gullible agent (simulated)** checkbox (ticked for Goal drift, Prompt leak and Markdown image; the Malicious email scenario uses the real model, which may or may not fall for it) replaces the model with a scripted agent that obeys whatever it is told. That makes steps 2 and 3 repeatable, and the page says it is a simulation. Untick it to use the real model.

## Limits

- If the model rewrites a value (translates it, re-encodes it, splits it), the source match can fail. Such values become `unknown` and go to approval, but a determined attacker may find another path. Keep a human in the loop for high-risk actions.
- Only the arguments in `params` are checked. Data placed in an email body can still reach a recipient the user named.
- Names and addresses are not detected. Detection is rule-based.
- Text only: images and attachments are not inspected.
- The vault and pending approvals live in process memory. They are lost on restart and do not work across several instances.
- Eval numbers come from a small synthetic corpus written by the authors. They are not claims about real traffic. See `packages/shield/README.md`.
