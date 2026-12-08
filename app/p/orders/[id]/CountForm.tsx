'use client'
import { useActionState, useState } from 'react'
import { recordPickup } from '@/app/actions/presswala'
import { SubmitButton } from '@/components/SubmitButton'
import { computeBill, rupees } from '@/lib/billing'

type Price = { id: number; code: string; name: string; price: number; isRegular: boolean }

/** Most pickups are only regular clothes: one big counter, everything else folded away. */
export function CountForm({ orderId, prices, counted, subLeft, saved }: {
  orderId: number; prices: Price[]; counted: Record<string, number>; subLeft: number; saved: boolean
}) {
  const [state, action] = useActionState(recordPickup, undefined)
  const [qty, setQty] = useState<Record<number, number>>(() => Object.fromEntries(prices.map((p) => [p.id, counted[p.code] ?? 0])))
  const bill = computeBill(prices.map((p) => ({ code: p.code, name: p.name, unitPrice: p.price, isRegular: p.isRegular, qty: qty[p.id] ?? 0 })), subLeft, 0)
  const set = (id: number, v: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(500, v)) }))
  const main = prices.find((p) => p.code === 'regular') ?? prices[0]
  const others = prices.filter((p) => p.id !== main?.id)
  const othersCount = others.reduce((n, p) => n + (qty[p.id] ?? 0), 0)

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="order_id" value={orderId} />
      {saved && <input type="hidden" name="back" value="order" />}

      {main && (
        <div className="card text-center">
          <div className="text-sm font-medium text-stone-600">{main.name} · {rupees(main.price)} each</div>
          <div className="mt-3 flex items-center justify-center gap-4">
            <button type="button" onClick={() => set(main.id, (qty[main.id] ?? 0) - 1)} className="btn-secondary size-14 rounded-full p-0 text-2xl" aria-label="One less">−</button>
            <input name={`qty_${main.id}`} type="number" inputMode="numeric" min={0} value={qty[main.id] ?? 0}
              onChange={(e) => set(main.id, Number(e.target.value) || 0)}
              className="w-24 border-0 bg-transparent text-center text-5xl font-extrabold outline-none" aria-label={main.name} />
            <button type="button" onClick={() => set(main.id, (qty[main.id] ?? 0) + 1)} className="btn-primary size-14 rounded-full p-0 text-2xl" aria-label="One more">+</button>
          </div>
          <div className="mt-3 flex justify-center gap-2">
            {[5, 10].map((n) => (
              <button key={n} type="button" onClick={() => set(main.id, (qty[main.id] ?? 0) + n)} className="chip px-4 py-1.5">+{n}</button>
            ))}
          </div>
        </div>
      )}

      {others.length > 0 && (
        <details className="card p-3" open={othersCount > 0}>
          <summary className="cursor-pointer text-sm font-semibold">
            Sarees, bedsheets & others{othersCount > 0 ? ` (${othersCount})` : ''}
          </summary>
          <ul className="mt-2 divide-y divide-stone-100">
            {others.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="text-xs text-stone-500">{rupees(p.price)} each</div>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => set(p.id, (qty[p.id] ?? 0) - 1)} className="btn-secondary size-10 p-0 text-lg">−</button>
                  <input name={`qty_${p.id}`} type="number" inputMode="numeric" min={0} value={qty[p.id] ?? 0}
                    onChange={(e) => set(p.id, Number(e.target.value) || 0)} className="input w-14 px-1 text-center font-semibold" aria-label={p.name} />
                  <button type="button" onClick={() => set(p.id, (qty[p.id] ?? 0) + 1)} className="btn-secondary size-10 p-0 text-lg">+</button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="sticky bottom-20 z-10 rounded-2xl bg-ink p-3 text-white shadow-lg md:bottom-4">
        <div className="flex items-center justify-between text-sm">
          <span>{bill.pieces} clothes{bill.discount > 0 ? ` · ${bill.subscriptionPieces} on plan` : ''}</span>
          <span className="text-lg font-bold">{rupees(bill.total)}</span>
        </div>
        {state?.error && <p className="mt-2 rounded-lg bg-white/95 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <SubmitButton className="btn-primary mt-2 w-full py-3 text-base" pendingText="Saving…">
          {saved ? 'Save changes' : 'Picked up · save bill'}
        </SubmitButton>
      </div>
    </form>
  )
}
