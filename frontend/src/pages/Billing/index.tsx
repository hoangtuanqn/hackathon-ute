import { useState } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import PageHeader from '@/components/ui/PageHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import { changePlan, fetchAccount, topup } from '@/features/account/accountSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { usd } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PlanDef } from '@/types/billing';
import { errorMessage } from '@/utils/apiError';

export default function Billing() {
  const dispatch = useAppDispatch();
  const { data: acc, status, error: loadError } = useAppSelector((s) => s.account);
  const [target, setTarget] = useState<PlanDef | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (status === 'error' && !acc) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/30 bg-red/5 p-5 text-sm text-red">
        <span>{loadError ?? 'Could not load billing information.'}</span>
        <Button size="md" variant="outline" onClick={() => void dispatch(fetchAccount())}>Retry</Button>
      </div>
    );
  }

  if (!acc) {
    return (
      <div className="space-y-8" aria-busy="true">
        <div className="h-14 w-64 animate-pulse rounded-xl bg-ink/5" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl border border-line bg-paper" />
          <div className="h-44 animate-pulse rounded-xl border border-line bg-paper" />
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl border border-line bg-paper" />
          ))}
        </div>
      </div>
    );
  }

  const { plan, balanceCents, runsThisMonth } = acc;

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(done);
      setTarget(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const price = (p: PlanDef) => (p.priceCents ? `${usd(p.priceCents)} / month` : 'Free');
  const charge = target && target.priceCents > plan.priceCents ? target.priceCents : 0;

  return (
    <>
      <PageHeader title="Billing" subtitle="Manage your plan and wallet. Demo mode: no real money moves and no card is needed." />
      <div aria-live="polite">
        {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</p>}
        {error && !target && <p role="alert" className="mb-4 rounded-lg bg-red/10 px-4 py-2 text-sm text-red">{error}</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Wallet">
          <p className="text-3xl font-semibold tabular-nums text-ink">{usd(balanceCents)}</p>
          <p className="mt-1 text-sm text-sub">Used to pay for plan upgrades.</p>
          <p className="mt-4 text-sm font-semibold text-ink">Add funds (simulated)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {acc.topupAmountsCents.map((a) => (
              <Button key={a} size="md" variant="outline" disabled={busy} onClick={() => void run(() => dispatch(topup(a)).unwrap(), `${usd(a)} added to your wallet.`)}>+ {usd(a)}</Button>
            ))}
          </div>
        </Card>

        <Card title="Current plan">
          <p className="text-3xl font-semibold text-ink">{plan.name}</p>
          <p className="mt-1 text-sm tabular-nums text-sub">{price(plan)}</p>
          <p className="mt-4 text-sm tabular-nums text-sub">{runsThisMonth.toLocaleString()} of {plan.runsPerMonth.toLocaleString()} playground runs used this month</p>
          <div className="mt-2"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Runs used this month" /></div>
        </Card>
      </div>

      <h2 className="mt-10 mb-4 text-lg font-semibold text-ink">Plans</h2>
      <div className="grid gap-6 md:grid-cols-3">
        {acc.plans.map((p) => {
          const current = p.id === plan.id;
          return (
            <Card key={p.id} className={cn('flex flex-col', current && 'border-blue ring-1 ring-blue')}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-ink">{p.name}</h3>
                {current && <span className="rounded-full bg-blue/10 px-2.5 py-0.5 text-xs font-semibold text-blue">Current</span>}
              </div>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{price(p)}</p>
              <ul className="mt-4 space-y-2 text-sm text-sub">{p.features.map((f) => <li key={f}>✓ {f}</li>)}</ul>
              <div className="mt-auto pt-6">
                {current ? (
                  <Button size="block" variant="outline" disabled>Your plan</Button>
                ) : (
                  <Button size="block" onClick={() => { setError(''); setTarget(p); }}>
                    {p.priceCents > plan.priceCents ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
        <Card className="flex flex-col">
          <h3 className="text-lg font-semibold text-ink">Enterprise</h3>
          <p className="mt-1 text-2xl font-semibold text-ink">Custom</p>
          <ul className="mt-4 space-y-2 text-sm text-sub">
            <li>✓ Self-hosted / VPC</li>
            <li>✓ SSO, RBAC, SLA</li>
            <li>✓ Custom policies</li>
          </ul>
          <div className="mt-auto pt-6"><Button size="block" variant="outline" href="mailto:sales@bithawk.test">Talk to us</Button></div>
        </Card>
      </div>

      <h2 className="mt-10 mb-4 text-lg font-semibold text-ink">Transactions</h2>
      <Card className="overflow-x-auto p-0">
        {acc.transactions.length ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream/60 text-xs uppercase tracking-wider text-sub">
              <tr>
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-5 py-3 font-semibold">Description</th>
                <th className="px-5 py-3 text-right font-semibold">Amount</th>
                <th className="px-5 py-3 text-right font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {acc.transactions.map((t) => (
                <tr key={t.id} className="transition-colors hover:bg-cream/60">
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-xs tabular-nums text-sub">{new Date(t.createdAt).toLocaleString()}</td>
                  <td className="px-5 py-3 text-ink">{t.description}</td>
                  <td className={cn('whitespace-nowrap px-5 py-3 text-right font-mono text-xs font-semibold tabular-nums', t.amountCents < 0 ? 'text-ink' : 'text-emerald-700')}>
                    {t.amountCents > 0 ? '+' : ''}{usd(t.amountCents)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-xs tabular-nums text-sub">{usd(t.balanceAfterCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="p-6 text-center text-sm text-sub">No transactions yet.</p>}
      </Card>

      {target && (
        <Modal
          title={`${target.priceCents > plan.priceCents ? 'Upgrade' : 'Switch'} to ${target.name}?`}
          dismissible={!busy}
          onClose={() => { if (!busy) setTarget(null); }}
        >
          <dl className="space-y-1.5 tabular-nums">
            <div className="flex justify-between"><dt>Charge today</dt><dd className="font-semibold text-ink">{usd(charge)}</dd></div>
            <div className="flex justify-between"><dt>Wallet balance</dt><dd>{usd(balanceCents)}</dd></div>
            <div className="flex justify-between"><dt>Balance after</dt><dd>{usd(balanceCents - charge)}</dd></div>
          </dl>
          {target.priceCents < plan.priceCents && <p className="mt-3">Switching down is free and takes effect now. Unused time is not refunded.</p>}
          {charge > balanceCents && <p role="alert" className="mt-3 text-red">Your balance is too low. Add funds first.</p>}
          {error && <p role="alert" className="mt-3 text-red">{error}</p>}
          <div className="mt-5 flex justify-end gap-3">
            <Button size="md" variant="outline" disabled={busy} onClick={() => setTarget(null)}>Cancel</Button>
            <Button size="md" disabled={busy || charge > balanceCents} onClick={() => void run(() => dispatch(changePlan(target.id)).unwrap(), `You are now on the ${target.name} plan.`)}>
              {busy ? 'Updating…' : 'Confirm'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
