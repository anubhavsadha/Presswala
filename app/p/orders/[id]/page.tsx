import Link from 'next/link'
import { notFound } from 'next/navigation'
import { declineOrder, deliverOrder } from '@/app/actions/presswala'
import { SubmitButton } from '@/components/SubmitButton'
import { Card, PageHeader, StatusBadge } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { rupees } from '@/lib/billing'
import { slotLabel } from '@/lib/constants'
import { activeSubscription, balance, priceList } from '@/lib/data'
import { formatDate } from '@/lib/dates'
import { sql } from '@/lib/db'
import { CountForm } from './CountForm'

export default async function PresswalaOrder({ params }: PageProps<'/p/orders/[id]'>) {
  const s = await requireRole('presswala')
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  const [o] = await sql<{
    id: number; customer_id: number; status: string; service_date: string; pickup_mode: string; pickup_slot: string
    return_mode: string; return_date: string; return_slot: string; est_pieces: number; notes: string; total: number
    subtotal: number; discount: number; subscription_pieces: number; name: string; phone: string; address: string; landmark: string; area_name: string
  }[]>`
    SELECT o.*, u.name, u.phone, h.address, h.landmark, a.name AS area_name
    FROM orders o JOIN users u ON u.id = o.customer_id JOIN households h ON h.user_id = o.customer_id JOIN areas a ON a.id = o.area_id
    WHERE o.id = ${id} AND o.presswala_id = ${s.uid}`
  if (!o) notFound()
  const [prices, items, sub, bal] = await Promise.all([
    priceList(s.uid),
    sql<{ code: string; qty: number }[]>`SELECT code, qty FROM order_items WHERE order_id = ${o.id}`,
    activeSubscription(o.customer_id),
    balance(o.customer_id, s.uid),
  ])
  const counted = Object.fromEntries(items.map((i) => [i.code, i.qty]))
  const subLeft = sub && sub.presswala_id === s.uid ? sub.pieces_total - sub.pieces_used + (o.subscription_pieces || 0) : 0
  const editable = ['requested', 'accepted', 'picked_up', 'ready'].includes(o.status)

  const picked = o.status === 'picked_up' || o.status === 'ready'
  return (
    <div className="space-y-4">
      <PageHeader title={editable && !picked ? 'Count clothes · गिनें' : `Order #${o.id}`} back="/p" action={<StatusBadge status={o.status} hindi />} />
      <Card className="p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold">{o.address}</div>
            <div className="text-sm text-stone-600">{o.name} · {o.area_name}</div>
            <div className="text-xs text-stone-500">Back {formatDate(o.return_date)}, {slotLabel(o.return_slot)}{o.return_mode === 'self_collect' ? ' (collects)' : ''}</div>
            {o.notes && <div className="mt-1 text-sm text-amber-800">📝 {o.notes}</div>}
          </div>
          <a href={`tel:${o.phone}`} className="btn-secondary size-10 shrink-0 p-0" aria-label="Call">📞</a>
        </div>
      </Card>

      {editable && (
        <CountForm orderId={o.id} prices={prices.map((p) => ({ id: p.id, code: p.code, name: p.name, price: p.price, isRegular: p.is_regular }))}
          counted={counted} subLeft={subLeft} saved={items.length > 0} />
      )}

      {!editable && items.length > 0 && (
        <Card><div className="flex justify-between font-semibold"><span>Total billed</span><span>{rupees(o.total)}</span></div></Card>
      )}

      {picked && (
        <form action={deliverOrder}>
          <input type="hidden" name="order_id" value={o.id} />
          <SubmitButton className="btn-secondary w-full py-3">🏠 Mark delivered · दे दिया</SubmitButton>
        </form>
      )}
      {bal.owed > 0 && (
        <Link href={`/p/customers/${o.customer_id}`} className="block text-center text-sm text-stone-500 underline">Khata: {rupees(bal.owed)} to collect</Link>
      )}

      {(o.status === 'requested' || o.status === 'accepted') && (
        <details className="text-sm">
          <summary className="cursor-pointer text-center text-stone-500">Can&apos;t do this pickup?</summary>
          <form action={declineOrder} className="mt-2 flex gap-2">
            <input type="hidden" name="order_id" value={o.id} />
            <input name="reason" placeholder="Reason, e.g. on leave" className="input" />
            <SubmitButton className="btn-danger shrink-0">Cancel it</SubmitButton>
          </form>
          <p className="mt-1 text-xs text-stone-500">The customer sees it cancelled and can book again.</p>
        </details>
      )}
    </div>
  )
}
