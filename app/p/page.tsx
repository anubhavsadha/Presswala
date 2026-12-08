import Link from 'next/link'
import { deliverOrder } from '@/app/actions/presswala'
import { SubmitButton } from '@/components/SubmitButton'
import { Card, Empty, Notice } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { rupees } from '@/lib/billing'
import { slotLabel, WEEKDAYS } from '@/lib/constants'
import { dayPlan, materializeSchedules, weekForecast, type StopOrder } from '@/lib/data'
import { addDays, formatDate, isValidDate, todayIST, weekday } from '@/lib/dates'
import { sql } from '@/lib/db'
import { mapsLinks, type PlannedRoute, type RouteStop } from '@/lib/optimize'

export const metadata = { title: 'Today' }

export default async function PresswalaToday({ searchParams }: PageProps<'/p'>) {
  const s = await requireRole('presswala')
  const q = await searchParams
  const date = typeof q.date === 'string' && isValidDate(q.date) ? q.date : todayIST()
  const isToday = date === todayIST()
  await materializeSchedules({ presswalaId: s.uid })
  const [plan, week, [done]] = await Promise.all([
    dayPlan(s.uid, date),
    weekForecast(s.uid),
    sql<{ picked: number; delivered: number }[]>`
      SELECT count(*) FILTER (WHERE picked_up_at::date = ${date}::date)::int AS picked,
             count(*) FILTER (WHERE delivered_at::date = ${date}::date)::int AS delivered
      FROM orders WHERE presswala_id = ${s.uid}`,
  ])
  const pw = plan.presswala!

  // What each drop customer owes, so "Delivered + paid" can show the exact amount.
  const dropIds = [...plan.evening.stops, ...plan.selfCollects].map((o) => o.customer_id)
  const owedRows = dropIds.length ? await sql<{ customer_id: number; owed: number }[]>`
    SELECT customer_id, COALESCE(sum(CASE WHEN kind = 'charge' THEN amount WHEN confirmed THEN -amount ELSE 0 END), 0)::float AS owed
    FROM ledger_entries WHERE presswala_id = ${s.uid} AND customer_id = ANY(${dropIds}::bigint[]) GROUP BY customer_id` : []
  const owed = new Map(owedRows.map((r) => [r.customer_id, Math.max(0, Math.round(r.owed))]))

  const pickups = plan.morning.stops.length + plan.selfDrops.length
  const drops = plan.evening.stops.length + plan.selfCollects.length
  const maxLoad = Math.max(pw.daily_piece_capacity, ...week.map((d) => d.pieces), 1)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/p?date=${addDays(date, -1)}`} className="btn-ghost px-3" aria-label="Previous day">‹</Link>
        <div className="text-center">
          <h1 className="text-xl font-bold">{formatDate(date)}</h1>
          <p className="text-sm text-stone-500">{pickups} pickup{pickups === 1 ? '' : 's'} · {drops} drop{drops === 1 ? '' : 's'}{plan.estPieces ? ` · ~${plan.estPieces} clothes` : ''}</p>
        </div>
        <Link href={`/p?date=${addDays(date, 1)}`} className="btn-ghost px-3" aria-label="Next day">›</Link>
      </div>

      {!pw.verified && (
        <Notice>⏳ Istrify is verifying your account (usually the same day). Homes can book you after that. Meanwhile, check your rates in Settings.</Notice>
      )}
      {q.saved && <Notice tone="green">✓ Saved. Bill added to the customer&apos;s khata.</Notice>}
      {isToday && (done.picked > 0 || done.delivered > 0) && (
        <p className="text-center text-sm text-emerald-700">✓ Done today: {done.picked} picked up · {done.delivered} delivered</p>
      )}

      <Route title="Pickups · उठाना" hint="Morning, in the best order" route={plan.morning} start={plan.start} kind="pickup" owed={owed} />

      {plan.selfDrops.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Dropping at your stall</h2>
          <div className="space-y-2">{plan.selfDrops.map((o) => <Stop key={o.id} o={o} kind="pickup" owed={owed} />)}</div>
        </section>
      )}

      <Route title="Drops · देना" hint="Evening, in the best order" route={plan.evening} start={plan.start} kind="drop" owed={owed} />

      {plan.selfCollects.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold">Collecting from your stall</h2>
          <div className="space-y-2">{plan.selfCollects.map((o) => <Stop key={o.id} o={o} kind="drop" owed={owed} />)}</div>
        </section>
      )}

      {plan.inShop.length > 0 && (
        <p className="text-center text-sm text-stone-500">
          {plan.inShop.length} more order{plan.inShop.length > 1 ? 's' : ''} at your stall for later days.{' '}
          <Link href="/p/orders?f=shop" className="text-brand-700 underline">See</Link>
        </p>
      )}

      <Card>
        <div className="mb-2 text-sm font-semibold">Next 7 days · अगले 7 दिन</div>
        <div className="flex items-end gap-1.5">
          {week.map((d) => (
            <Link key={d.date} href={`/p?date=${d.date}`} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[11px] text-stone-500">{d.pieces}</span>
              <div className="flex h-16 w-full items-end rounded bg-stone-100">
                <div className={`w-full rounded ${d.pieces > pw.daily_piece_capacity ? 'bg-red-500' : 'bg-brand-500'}`}
                  style={{ height: `${Math.max(4, (d.pieces / maxLoad) * 100)}%` }} />
              </div>
              <span className={`text-[11px] ${d.date === date ? 'font-bold text-brand-700' : 'text-stone-500'}`}>{WEEKDAYS[weekday(d.date)]}</span>
            </Link>
          ))}
        </div>
        <p className="mt-2 text-xs text-stone-500">Clothes expected per day. Red = more than your {pw.daily_piece_capacity}/day.</p>
      </Card>
    </div>
  )
}

function Route({ title, hint, route, start, kind, owed }: {
  title: string; hint: string; route: PlannedRoute<StopOrder & RouteStop>; start: { lat: number; lng: number } | null
  kind: 'pickup' | 'drop'; owed: Map<number, number>
}) {
  const links = mapsLinks(start, route.stops)
  return (
    <section>
      <div className="mb-2 flex items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-xs text-stone-500">{hint}{route.totalKm ? ` · ${route.totalKm.toFixed(1)} km walk` : ''}</p>
        </div>
        {links[0] && (
          <a href={links[0]} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-xs">🧭 Maps</a>
        )}
      </div>
      {route.stops.length === 0 ? (
        <Empty>{kind === 'pickup' ? 'No pickups.' : 'No drops.'}</Empty>
      ) : (
        <div className="space-y-2">
          {route.stops.map((o, i) => {
            const slot = kind === 'pickup' ? o.pickup_slot : o.return_slot
            const prev = i > 0 ? (kind === 'pickup' ? route.stops[i - 1].pickup_slot : route.stops[i - 1].return_slot) : null
            return (
              <div key={o.id}>
                {slot !== prev && <div className="mb-1 mt-3 text-xs font-semibold uppercase tracking-wide text-stone-500">{slotLabel(slot)}</div>}
                <Stop o={o} kind={kind} seq={o.seq} owed={owed} />
              </div>
            )
          })}
          {links.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {links.slice(1).map((l, i) => (
                <a key={l} href={l} target="_blank" rel="noreferrer" className="text-xs text-brand-700 underline">Maps part {i + 2}</a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function Stop({ o, kind, seq, owed }: { o: StopOrder; kind: 'pickup' | 'drop'; seq?: number; owed: Map<number, number> }) {
  const due = owed.get(o.customer_id) ?? 0
  const late = kind === 'drop' && o.return_date < todayIST()
  return (
    <div className="card p-3">
      <div className="flex items-start gap-3">
        {seq != null && <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">{seq}</span>}
        <div className="min-w-0 flex-1">
          <div className="font-semibold leading-snug">{o.address}</div>
          <div className="text-sm text-stone-600">{o.customer_name} · {o.area_name}</div>
          <div className="text-xs text-stone-500">
            {kind === 'pickup' ? `~${o.est_pieces} clothes` : `${o.est_pieces} clothes`}
            {o.source === 'schedule' && ' · weekly'}
            {late && <span className="font-semibold text-red-600"> · late, was due {formatDate(o.return_date)}</span>}
          </div>
          {o.notes && <div className="mt-1 text-xs text-amber-800">📝 {o.notes}</div>}
        </div>
        <a href={`tel:${o.phone}`} className="btn-secondary size-10 shrink-0 p-0" aria-label={`Call ${o.customer_name}`}>📞</a>
      </div>
      <div className="mt-3">
        {kind === 'pickup' ? (
          <Link href={`/p/orders/${o.id}`} className="btn-primary w-full py-3">Picked up · गिनें →</Link>
        ) : (
          <div className={`grid gap-2 ${due > 0 ? 'grid-cols-2' : ''}`}>
            <form action={deliverOrder}>
              <input type="hidden" name="order_id" value={o.id} />
              <SubmitButton className={`${due > 0 ? 'btn-secondary' : 'btn-primary'} w-full py-3`} pendingText="…">Delivered</SubmitButton>
            </form>
            {due > 0 && (
              <form action={deliverOrder}>
                <input type="hidden" name="order_id" value={o.id} />
                <input type="hidden" name="paid" value="cash" />
                <SubmitButton className="btn-primary w-full py-3" pendingText="…">Delivered + got {rupees(due)}</SubmitButton>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
