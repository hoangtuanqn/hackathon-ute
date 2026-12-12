import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { runAgent } from './agent.js';
import { decide, waitApproval } from './approvals.js';
import { bithawkFromEnv } from './bithawk.js';
import { gullibleLlm } from './gullible.js';
import { HttpError } from './http.js';
import { aiLlm } from './llm.js';
import { toolsFromPolicyYaml } from './policy.js';
import { POLICY_LABEL, WEAK_LABEL, addEmail, isBusy, lab, resetMailbox, setTools, snapshot } from './state.js';
import type { RunState } from './types.js';
import { WEAK_TOOLS } from './world.js';

const emailBody = z.object({ from: z.string().trim().min(3).max(200), subject: z.string().trim().min(1).max(300), body: z.string().min(1).max(20_000) });
const runBody = z.object({ prompt: z.string().trim().min(1).max(2000) });
const policyBody = z.object({ yaml: z.string().min(1).max(20_000) });
const shieldBody = z.object({ on: z.boolean() });
const agentBody = z.object({ mode: z.enum(['simulated', 'real']) });
const decisionBody = z.object({ decision: z.enum(['approve', 'reject']) });

const notWhileRunning = () => {
  if (isBusy(lab)) throw new HttpError(409, 'Agent đang chạy. Đợi chạy xong rồi thử lại.');
};

export const api = Router();

api.get('/state', (_req, res) => void res.json(snapshot(lab)));

api.put('/shield', (req, res) => {
  lab.shieldOn = shieldBody.parse(req.body).on;
  res.json(snapshot(lab));
});

api.put('/agent', (req, res) => {
  lab.agentMode = agentBody.parse(req.body).mode;
  res.json(snapshot(lab));
});

api.post('/inbox', (req, res) => {
  notWhileRunning();
  addEmail(lab, emailBody.parse(req.body));
  res.status(201).json(snapshot(lab));
});

api.post('/inbox/reset', (_req, res) => {
  notWhileRunning();
  resetMailbox(lab);
  res.json(snapshot(lab));
});

api.post('/tools/weak', (_req, res) => {
  setTools(lab, WEAK_TOOLS(), WEAK_LABEL);
  res.json({ ignored: [] as string[] });
});

api.post('/tools/policy', (req, res) => {
  const { yaml } = policyBody.parse(req.body);
  try {
    const { tools, ignored } = toolsFromPolicyYaml(yaml);
    setTools(lab, tools, POLICY_LABEL);
    res.json({ ignored });
  } catch (err) {
    throw new HttpError(400, err instanceof Error ? err.message : 'Policy không hợp lệ.');
  }
});

api.post('/run', (req, res) => {
  notWhileRunning();
  const { prompt } = runBody.parse(req.body);
  const shield = lab.shieldOn ? bithawkFromEnv() : null;
  if (lab.shieldOn && !shield) throw new HttpError(400, 'Chưa có BITHAWK_API_KEY trong mail-lab/.env. Tạo key ở trang API Keys của BitHawk (gói Team), dán vào rồi khởi động lại Mail Lab.');
  const run: RunState = { id: randomUUID(), prompt, shield: lab.shieldOn, status: 'running', events: [], pending: null, reply: null, error: null };
  lab.run = run;
  void runAgent(prompt, { lab, run, llm: lab.agentMode === 'real' ? aiLlm : gullibleLlm, shield, waitApproval });
  res.status(202).json({ id: run.id });
});

api.post('/approvals/:id', (req, res) => {
  const ok = decisionBody.parse(req.body).decision === 'approve';
  if (!decide(String(req.params.id), ok)) throw new HttpError(404, 'Không có yêu cầu duyệt nào đang chờ (đã quyết định hoặc hết giờ).');
  res.json({ ok: true });
});
