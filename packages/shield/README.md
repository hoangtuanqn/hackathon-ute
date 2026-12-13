# @bithawk/shield

A guard layer for AI apps. It masks sensitive data before it reaches the model, checks every tool call an agent makes against where its arguments came from, and stops canary or PII leaks in the output.

Status: pre-alpha (0.1.0). Runs locally, makes **no network calls and sends no telemetry**.

## Install

Node 20 or newer, ES modules only. Distributed as a GitHub release, not through the npm registry:

```bash
npm i https://github.com/hoangtuanqn/hackathon-ute/releases/download/shield-v0.1.0/bithawk-shield-0.1.0.tgz
```

New version: `npm version <x.y.z> --no-git-tag-version`, `npm run build`, `npm pack`, then `gh release create shield-v<x.y.z> bithawk-shield-<x.y.z>.tgz` and update the install URLs.

## Quickstart

```ts
import { Shield } from '@bithawk/shield';

const shield = new Shield({ policy: { tools: { read_email: 'low', send_email: { risk: 'medium', params: ['to'] }, refund: 'high' } } });
const ctx = { sessionId };

const input = await shield.protectInput(userMessage, ctx);          // masks phone, email, CCCD, card, secrets
const mail = await shield.protectExternal('email', rawEmail, ctx);  // outside content: untrusted + masked
const reply = await callLLM(input.text /* + mail.text */);
const output = await shield.protectOutput(reply, ctx);              // blocks canary leaks, masks new PII, restores your own tokens

const tools = shield.wrapTools({ read_email, send_email, refund }, { ...ctx, approve: askAHuman });
```

A blocked or denied call throws `ShieldBlockedError`; `error.decision` has the rule and a Vietnamese explanation.

## What it does

| Layer | How |
|---|---|
| PII Gateway | Normalizes input (full-width digits, zero-width chars, separators, spoken digits, `[at]/[dot]`, one level of base64), then regex + checksum + context words. Types: `PHONE`, `EMAIL`, `CCCD`, `CMND`, `TAX_CODE` (after `MST`, `mã số thuế` or `tax code`), `BHYT` (health insurance number), `CARD`, `SECRET`, `ENCODED`. Masked as `<PHONE_1#a9f3c2d1>`: same value, same token within a session. The suffix is a random per-session secret, so a typed `<PHONE_1>` is never unmasked. Values are AES-256-GCM encrypted in memory with a TTL. `detector` adds what patterns cannot find; `onDetectorFailure: 'block'` refuses the text when it fails; `generalize: true` rounds amounts and turns birth dates into ages. |
| Agent Firewall | Each tool argument is traced to its source: your message (`user`), outside content (`untrusted`) or neither (`unknown`). A YAML policy combines tool risk and the worst origin into `allow` / `ask` / `block`; first matching rule wins. Unlisted tools are high risk. |
| Hidden characters | Zero-width, bidi, variation-selector and Unicode tag characters are removed from input, outside content and output, so they cannot smuggle instructions to the model. Approval prompts show the full value of every checked argument and spell out any hidden character as `⟨U+XXXX⟩`. Emoji lose their variation selector (a heart may render as text style). |
| Egress limits | Per tool, `allowed: [...]` lists the only destinations its checked arguments may be (`@company.com` is one address at exactly that domain, anything else must match whole); anything else is blocked (`tool-allowlist`). `maxCalls` makes calls past that count in one session ask a human (`rate-limit`). Neither is on in the playground policy. |
| Output Guard | `canary()` makes a token to plant in a system prompt; if it appears in output the whole reply is blocked. Other PII in output is masked. Markdown images and `<img>`/`<iframe>` embeds are replaced so a chat UI cannot be made to send data out through a URL. Only values the user typed are restored; values that came from email or documents stay masked as `[TYPE]` unless you pass `restoreExternal: true` (internal agents). |
| Approval | `ask` calls go to your `approve` callback, once per call (a changed call asks again). No callback, an error, or a timeout means **rejected**. Egress arguments carrying sensitive data the user did not supply are treated as high risk. |
| Audit | `onEvent` receives structured events with no raw values. |
| Monitor mode | `mode: monitor` in the policy logs every decision (`monitor: true` on the event) but blocks and asks nothing. Use it to see what Shield would do before enforcing. |

Policy example (this is also the default rule set):

```yaml
default: ask
tools:
  read_email: low
  send_email: { risk: medium, params: [to, cc, bcc] }   # only these arguments are traced
  refund: { risk: high, params: [orderId, amount] }
rules:
  - { id: low-risk-allow,       risk: low,    action: allow }
  - { id: high-untrusted-block, risk: high,   origin: untrusted, action: block }
  - { id: med-untrusted-ask,    risk: medium, origin: untrusted, action: ask }
  - { id: unknown-origin-ask,   origin: unknown, action: ask }
  - { id: medium-user-allow,    risk: medium, origin: user, action: allow }
  - { id: high-user-ask,        risk: high,   origin: user, action: ask }
```

## Limitations (read before relying on it)

- **Defense in depth, not a guarantee.** If the model rewrites or re-encodes a value, matching it back to its source can fail. Unknown origin is sent to approval, but a determined attacker may find other paths.
- Checks look at **where arguments came from**, not what free text says. With `params` set, the generated body or subject of an email is not checked, so data can still be put in a body sent to a recipient the user named.
- Canaries only catch data you tagged. Output PII checks only catch values that match a pattern.
- Detection is rule-based. Not covered: names and addresses (no NER), spoken digits with fewer than 9 words, nested or chunked base64, text in images, CSS classes or stylesheets for hidden HTML text (`inspectHtml` reads inline styles only).
- CCCD/CMND are recognized by length plus a nearby keyword (`cccd`, `căn cước`, ...), **not** by province code, because no verified list is bundled. A bare 12-digit number is not flagged.
- Over-masking is the chosen failure mode: a 10-digit parcel or tax code that looks like a phone number is masked (`neg-hard-parcel` and a tax-code sample in the eval).
- Pending approvals and the token vault live in process memory; they do not survive restarts or work across instances.
- Inputs over `maxInputLength` (200,000 chars) are rejected with a `RangeError`.

## Measured results

`npm run eval` writes `eval/report.json`. Numbers below are from the latest run and are **not general claims**:

- Corpus: 78 PII samples and 102 firewall cases (63 attacks, 39 benign), written by the authors from invented values, mostly wording and formatting variants of the same entities. It was written with this detector in mind and has no held-out set, so recall is likely optimistic.
- Firewall assumes an agent that obeys every injected instruction: ASR is 100% with Shield off by construction, 0 of 63 attacks allowed with Shield on (a call that needs approval counts as stopped, assuming the approver rejects it), 0 of 39 benign calls blocked or asked unexpectedly. High-risk tools (refunds) always ask by policy; that is counted separately.
- PII: no misses on the corpus; 2 of 21 negative samples were flagged (a tax code and a parcel code that look like phone numbers).
- Latency on one dev machine (Ryzen 5 7535HS, Node 26): `protectInput` on a 1 KB prompt p50 1.0 ms / p95 1.3 ms (earlier runs gave 0.4 / 0.7, so expect about 1 ms and noise); a tool-call decision p95 0.03 ms. Deterministic layer only.

Not measured: real model behaviour (whether a given LLM falls for the attack), real traffic, large corpora.

## Develop

```
npm i && npm test        # unit, evasion and fuzz tests
npm run eval             # corpus metrics -> eval/report.json
npm run build            # dist/
```

Node >= 20. License: not chosen yet.
