import Link from 'next/link'
import { setVerified } from '@/app/actions/admin'
import { SubmitButton } from '@/components/SubmitButton'
import { Card, PageHeader, Stat } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { rupees } from '@/lib/billing'
import { addDays, todayIST } from '@/lib/dates'
import { sql } from '@/lib/db'
import { CommissionForm } from './CommissionForm'
import { getSettings } from '@/lib/data'

export default async function AdminHome() {
  await requireRole('admin')
  const today = todayIST()
  const monthStart = today.slice(0, 8) + '01'
  const [[k], areaRows, settings] = await Promise.all([
    sql<{ homes: number; presswalas: number; pending: number; today_orders: number; month_gmv: number; month_fee: number; subs: number; unserved: number; week_orders: number }[]>`
      SELECT
        (SELECT count(*) FROM households)::int AS homes,
        (SELECT count(*) FROM presswalas WHERE verified)::int AS presswalas,
        (SELECT count(*) FROM presswalas WHERE NOT verified)::int AS pending,
        (SELECT count(*) FROM orders WHERE service_date = ${today} AND status <> 'cancelled')::int AS today_orders,
        (SELECT count(*) FROM orders WHERE service_date BETWEEN ${addDays(today, -6)} AND ${today} AND status <> 'cancelled')::int AS week_orders,
        (SELECT COALESCE(sum(total), 0) FROM orders WHERE service_date >= ${monthStart} AND status IN ('picked_up','ready','delivered'))::float
          + (SELECT COALESCE(sum(price), 0) FROM subscriptions WHERE start_date >= ${monthStart} AND status <> 'cancelled')::float AS month_gmv,
        (SELECT COALESCE(sum(commission), 0) FROM orders WHERE service_date >= ${monthStart} AND status IN ('picked_up','ready','delivered'))::float
          + (SELECT COALESCE(sum(commission), 0) FROM subscriptions WHERE start_date >= ${monthStart} AND status <> 'cancelled')::float AS month_fee,
        (SELECT count(*) FROM subscriptions WHERE status = 'active')::int AS subs,
        (SELECT count(*) FROM households WHERE presswala_id IS NULL)::int AS unserved`,
    // Demand vs supply per area: where to recruit presswalas next.
    sql<{ id: number; name: string; homes: number; unserved: number; presswalas: number; capacity: number }[]>`
      SELECT a.id, a.name,
        (SELECT count(*) FROM households h WHERE h.area_id = a.id)::int AS homes,
        (SELECT count(*) FROM households h WHERE h.area_id = a.id AND h.presswala_id IS NULL)::int AS unserved,
        (SELECT count(*) FROM presswala_areas pa JOIN presswalas p ON p.user_id = pa.presswala_id WHERE pa.area_id = a.id AND p.verified)::int AS presswalas,
        (SELECT COALESCE(sum(p.capacity_homes - (SELECT count(*) FROM households x WHERE x.presswala_id = p.user_id)), 0)
           FROM presswala_areas pa JOIN presswalas p ON p.user_id = pa.presswala_id WHERE pa.area_id = a.id AND p.verified AND p.accepting)::int AS capacity
      FROM areas a WHERE a.active ORDER BY unserved DESC, homes DESC`,
    getSettings(),
  ])
  // The admin's to-do list: only things that need a person.
  const [pending, missed] = await Promise.all([
    sql<{ user_id: number; name: string; phone: string; areas: string; created_at: Date }[]>`
      SELECT p.user_id, u.name, u.phone, u.created_at,
        COALESCE((SELECT string_agg(a.name, ', ' ORDER BY a.name) FROM presswala_areas pa JOIN areas a ON a.id = pa.area_id
                  WHERE pa.presswala_id = p.user_id), '') AS areas
      FROM presswalas p JOIN users u ON u.id = p.user_id
      WHERE NOT p.verified AND u.active ORDER BY u.created_at`,
    sql<{ id: number; service_date: string; customer: string; customer_phone: string; presswala: string; presswala_phone: string }[]>`
      SELECT o.id, o.service_date, c.name AS customer, c.phone AS customer_phone, p.name AS presswala, p.phone AS presswala_phone
      FROM orders o JOIN users c ON c.id = o.customer_id JOIN users p ON p.id = o.presswala_id
      WHERE o.status IN ('requested', 'accepted') AND o.service_date < ${today}
        AND o.service_date >= ${addDays(today, -7)}
      ORDER BY o.service_date DESC LIMIT 20`,
  ])
  const waiting = areaRows.filter((a) => a.unserved > 0)
  const nothingToDo = !pending.length && !missed.length && !waiting.length

  return (
    <div className="space-y-5">
      <PageHeader title="Overview" />

      <Card className={nothingToDo ? 'border-emerald-200 bg-emerald-50' : 'border-amber-300'}>
        <h2 className="mb-2 font-semibold">{nothingToDo ? '✓ Nothing needs you right now' : 'To do'}</h2>
        {pending.length > 0 && (
          <div className="mb-3">
            <div className="mb-1 text-sm font-medium text-stone-600">Approve new presswalas ({pending.length})</div>
            <ul className="divide-y divide-stone-100">
              {pending.map((p) => (
                <li key={p.user_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <div className="font-medium">{p.name} <a href={`tel:${p.phone}`} className="text-sm font-normal text-brand-700">{p.phone}</a></div>
                    <div className="text-xs text-stone-500">{p.areas || 'No areas'} · joined {p.created_at.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</div>
                  </div>
                  <form action={setVerified}>
                    <input type="hidden" name="presswala_id" value={p.user_id} />
                    <input type="hidden" name="verified" value="1" />
                    <SubmitButton className="btn-primary px-4 py-1.5 text-sm" pendingText="…">Approve</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
            <p className="text-xs text-stone-500">Call first to check ID and stall. Approving links waiting homes in his areas automatically.</p>
          </div>
        )}
        {missed.length > 0 && (
          <div className="mb-3">
            <div className="mb-1 text-sm font-medium text-stone-600">Pickups that didn&apos;t happen ({missed.length})</div>
            <ul className="divide-y divide-stone-100 text-sm">
              {missed.map((m) => (
                <li key={m.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                  <span>#{m.id} · {m.service_date} · {m.customer} <a href={`tel:${m.customer_phone}`} className="text-brand-700">call</a></span>
                  <span className="text-stone-500">{m.presswala} <a href={`tel:${m.presswala_phone}`} className="text-brand-700">call</a></span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {waiting.length > 0 && (
          <div>
            <div className="mb-1 text-sm font-medium text-stone-600">Homes waiting for a presswala</div>
            <p className="text-sm">{waiting.map((a) => `${a.name} (${a.unserved})`).join(' · ')}</p>
            <p className="text-xs text-stone-500">Recruit a presswala there. They are linked automatically once approved.</p>
          </div>
        )}
      </Card>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Households" value={k.homes} hint={k.unserved ? `${k.unserved} without presswala` : 'All served'} />
        <Stat label="Presswalas" value={k.presswalas} hint={k.pending ? <Link href="/admin/presswalas" className="text-amber-700 underline">{k.pending} awaiting approval</Link> : 'none pending'} />
        <Stat label="Orders today" value={k.today_orders} hint={`${k.week_orders} in last 7 days`} />
        <Stat label="Active plans" value={k.subs} />
        <Stat label="GMV this month" value={rupees(Math.round(k.month_gmv))} />
        <Stat label="Platform fee this month" value={rupees(Math.round(k.month_fee))} />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <h2 className="mb-2 font-semibold">Supply vs demand by area</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-stone-500">
                <tr><th className="py-1">Area</th><th>Homes</th><th>Unserved</th><th>Presswalas</th><th>Free capacity</th></tr>
              </thead>
              <tbody>
                {areaRows.filter((a) => a.homes > 0 || a.presswalas > 0).map((a) => (
                  <tr key={a.id} className="border-t border-stone-100">
                    <td className="py-1.5 font-medium">{a.name}</td>
                    <td>{a.homes}</td>
                    <td className={a.unserved ? 'font-semibold text-red-600' : ''}>{a.unserved}</td>
                    <td className={a.presswalas === 0 && a.homes > 0 ? 'font-semibold text-red-600' : ''}>{a.presswalas}</td>
                    <td className={a.capacity < 10 && a.presswalas > 0 ? 'text-amber-700' : ''}>{a.capacity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-stone-500">Areas with no homes or presswalas yet are hidden. Red rows need a presswala recruited; amber means presswalas there are nearly full.</p>
        </Card>
        <CommissionForm commissionPct={settings.commissionPct} subscriptionCommissionPct={settings.subscriptionCommissionPct} />
      </div>
    </div>
  )
}
