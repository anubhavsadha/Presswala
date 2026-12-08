import Link from 'next/link'
import { redirect } from 'next/navigation'
import { reportPayment } from '@/app/actions/customer'
import { QuickBook } from '@/components/QuickBook'
import { SubmitButton } from '@/components/SubmitButton'
import { Card, Notice } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { rupees, upiLink } from '@/lib/billing'
import { slotLabel, WEEKDAYS } from '@/lib/constants'
import { activeSubscription, balance, getHousehold, getPresswala, materializeSchedules, suggestPickup } from '@/lib/data'
import { formatDate, todayIST } from '@/lib/dates'
import { sql } from '@/lib/db'

type OpenOrder = {
  id: number; status: string; service_date: string; pickup_slot: string; pickup_mode: string
  return_date: string; return_slot: string; return_mode: string; total: number; est_pieces: number
}

export default async function CustomerHome({ searchParams }: PageProps<'/c'>) {
  const s = await requireRole('customer')
  const q = await searchParams
  const h = await getHousehold(s.uid)
  if (!h) redirect('/login')
  const first = s.name.split(' ')[0]

  // Nobody serves this area yet: say so plainly, nothing for the customer to do.
  if (!h.presswala_id) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Namaste, {first} 👋</h1>
        <Card className="border-amber-200 bg-amber-50">
          <div className="text-3xl">⏳</div>
          <h2 className="mt-2 text-lg font-bold">No presswala in {h.area_name} yet</h2>
          <p className="mt-1 text-sm text-stone-700">
            You&apos;re on the list. As soon as a presswala in {h.area_name} joins Istrify, he is linked to your home
            automatically and you can book. Nothing else to do.
          </p>
          <p className="mt-3 text-sm text-stone-600">
            Know your colony presswala? Ask him to sign up at <b>istrify.in</b> as a presswala.
          </p>
        </Card>
        <Link href="/c/account" className="block text-center text-sm text-stone-500 underline">Wrong society? Change it in Account</Link>
      </div>
    )
  }

  await materializeSchedules({ customerId: s.uid })
  const [pw, bal, sub, schedule, open, suggestion] = await Promise.all([
    getPresswala(h.presswala_id),
    balance(s.uid, h.presswala_id),
    activeSubscription(s.uid),
    sql<{ weekdays: number[] }[]>`SELECT weekdays FROM schedules WHERE customer_id = ${s.uid} AND active`.then((r) => r[0]),
    sql<OpenOrder[]>`
      SELECT id, status, service_date, pickup_slot, pickup_mode, return_date, return_slot, return_mode, total, est_pieces
      FROM orders WHERE customer_id = ${s.uid} AND status IN ('requested', 'accepted', 'picked_up', 'ready')
        AND (status IN ('picked_up', 'ready') OR service_date >= ${todayIST()})
      ORDER BY CASE WHEN status IN ('picked_up', 'ready') THEN 0 ELSE 1 END, service_date, pickup_slot LIMIT 3`,
    suggestPickup(s.uid, h.presswala_id, h.area_id),
  ])
  if (!pw) redirect('/c/account')
  const due = Math.max(0, bal.owed - bal.pending)
  const hasUpcomingPickup = open.some((o) => o.status === 'requested' || o.status === 'accepted')

  return (
    <div className="space-y-4">
      {q.booked && <Notice tone="green">✅ Booked. {pw.name.split(' ')[0]} will come at the time shown below.</Notice>}
      {q.subscribed && <Notice tone="green">✅ Plan active. Pay {pw.name.split(' ')[0]} the plan amount below.</Notice>}

      {open.map((o) => <OrderCard key={o.id} o={o} />)}

      {!hasUpcomingPickup && (
        <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 p-4 text-white shadow-sm">
          <div className="mb-3 text-sm opacity-90">Namaste, {first} 👋 Need clothes ironed?</div>
          {suggestion ? (
            <QuickBook
              date={suggestion.date}
              slot={suggestion.slot}
              returnSlot={suggestion.returnSlot}
              dayLabel={formatDate(suggestion.date)}
              slotLabel={slotLabel(suggestion.slot)}
              returnLabel={`${formatDate(suggestion.date)}, ${slotLabel(suggestion.returnSlot)}`}
              hint={suggestion.reason}
            />
          ) : (
            <p className="rounded-xl bg-white/15 p-3 text-sm">
              {pw.name.split(' ')[0]} is fully booked this week. <Link href="/c/book" className="font-semibold underline">See other times</Link>
            </p>
          )}
        </div>
      )}
      {hasUpcomingPickup && (
        <Link href="/c/book" className="block text-center text-sm font-semibold text-brand-700">+ Book another day</Link>
      )}

      <Card>
        {due > 0 ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm text-stone-500">To pay {pw.name.split(' ')[0]}</div>
              <div className="text-2xl font-bold">{rupees(due)}</div>
            </div>
            <div className="flex flex-col items-end gap-1">
              {pw.upi_id ? (
                <a href={upiLink(pw.upi_id, pw.name, due, 'Istrify')} className="btn-primary px-4">Pay by UPI</a>
              ) : (
                <span className="text-xs text-stone-500">Pay in cash</span>
              )}
              <form action={reportPayment}>
                <input type="hidden" name="amount" value={due} />
                <input type="hidden" name="method" value="upi" />
                <SubmitButton className="text-xs font-medium text-stone-500 underline" pendingText="Saving…">I&apos;ve already paid</SubmitButton>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <span className="font-medium text-emerald-700">✓ Nothing to pay</span>
            {bal.pending > 0 && <span className="text-xs text-amber-700">{rupees(bal.pending)} being confirmed</span>}
            <Link href="/c/khata" className="text-sm text-stone-500 underline">History</Link>
          </div>
        )}
        {due > 0 && <Link href="/c/khata" className="mt-2 block text-xs text-stone-500 underline">See history</Link>}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/c/schedule" className="card p-3 hover:border-brand-200">
          <div className="text-xs font-medium text-stone-500">Repeat weekly</div>
          <div className="mt-0.5 font-semibold">{schedule ? schedule.weekdays.map((d) => WEEKDAYS[d]).join(', ') : 'Set days →'}</div>
        </Link>
        <Link href="/c/plans" className="card p-3 hover:border-brand-200">
          <div className="text-xs font-medium text-stone-500">Monthly plan</div>
          <div className="mt-0.5 font-semibold">{sub ? `${sub.pieces_total - sub.pieces_used} pcs left` : 'Pay less per piece →'}</div>
        </Link>
      </div>

      <p className="text-center text-xs text-stone-500">
        Your presswala: <b>{pw.name}</b> · <a href={`tel:${pw.phone}`} className="text-brand-700">Call</a>
      </p>
    </div>
  )
}

function OrderCard({ o }: { o: OpenOrder }) {
  const withPresswala = o.status === 'picked_up' || o.status === 'ready'
  const step = withPresswala ? 1 : 0
  const title = withPresswala
    ? o.return_mode === 'doorstep'
      ? `Clothes back ${formatDate(o.return_date)}, ${slotLabel(o.return_slot)}`
      : `Ready to collect ${formatDate(o.return_date)}`
    : o.pickup_mode === 'doorstep'
      ? `Pickup ${formatDate(o.service_date)}, ${slotLabel(o.pickup_slot)}`
      : `Drop at stall ${formatDate(o.service_date)}, ${slotLabel(o.pickup_slot)}`
  return (
    <Link href={`/c/orders/${o.id}`} className="card block border-brand-200 hover:border-brand-400">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-brand-700">{withPresswala ? 'Being ironed' : 'Booked ✓'}</div>
          <div className="mt-0.5 text-lg font-bold leading-snug">{title}</div>
          {!withPresswala && (
            <div className="text-sm text-stone-500">Back {formatDate(o.return_date)}, {slotLabel(o.return_slot)}</div>
          )}
          {withPresswala && o.total > 0 && <div className="text-sm text-stone-500">{o.est_pieces} clothes · {rupees(o.total)}</div>}
        </div>
        <span className="text-sm text-stone-400">›</span>
      </div>
      <div className="mt-3 flex items-center gap-1">
        {['Booked', 'Picked up', 'Delivered'].map((label, i) => (
          <div key={label} className="flex flex-1 flex-col gap-1">
            <div className={`h-1.5 rounded-full ${i <= step ? 'bg-brand-500' : 'bg-stone-200'}`} />
            <span className={`text-[11px] ${i <= step ? 'font-semibold text-brand-700' : 'text-stone-400'}`}>{label}</span>
          </div>
        ))}
      </div>
    </Link>
  )
}
