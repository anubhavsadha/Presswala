'use client'
import { useActionState, useState } from 'react'
import { bookPickup } from '@/app/actions/customer'
import { SubmitButton } from '@/components/SubmitButton'
import { PICKUP_SLOTS, RETURN_SLOTS } from '@/lib/constants'
import type { SlotAdvice } from '@/lib/optimize'

/** Two taps and a button: pickup time and home time. Everything else is optional and folded away. */
export function BookForm({ date, advice, shop }: { date: string; advice: SlotAdvice[]; shop: string }) {
  const [state, action] = useActionState(bookPickup, undefined)
  const [selfDrop, setSelfDrop] = useState(false)
  const best = advice.find((a) => a.recommended)?.slot ?? advice.find((a) => !a.full)?.slot

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="service_date" value={date} />

      <fieldset>
        <legend className="label">{selfDrop ? 'When will you drop clothes at the stall?' : 'Pickup time'}</legend>
        <div className="grid gap-2">
          {PICKUP_SLOTS.map((slot) => {
            const a = advice.find((x) => x.slot === slot.id)
            const disabled = !selfDrop && !!a?.full
            return (
              <label key={slot.id}>
                <input type="radio" name="pickup_slot" value={slot.id} defaultChecked={slot.id === best}
                  disabled={disabled} className="peer sr-only" required />
                <span className="chip w-full justify-between py-3 text-base">
                  <span>{slot.label}</span>
                  <span className={`text-xs ${a?.recommended && !selfDrop ? 'font-semibold text-emerald-700' : 'text-stone-500'}`}>
                    {selfDrop ? '' : disabled ? (a?.reason ?? 'Full') : a?.recommended ? '★ Best time' : ''}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">I&apos;ll be home to get clothes back</legend>
        <div className="grid grid-cols-3 gap-2">
          {RETURN_SLOTS.map((slot) => (
            <label key={slot.id}>
              <input type="radio" name="return_slot" value={slot.id} defaultChecked={slot.id === '18-20'} className="peer sr-only" />
              <span className="chip w-full py-3">{slot.label}</span>
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-stone-500">Same evening. Clothes picked up after 11 am come back from 6 pm.</p>
      </fieldset>

      <details className="rounded-xl border border-stone-200 bg-white p-3">
        <summary className="cursor-pointer text-sm font-medium text-stone-700">More options</summary>
        <div className="mt-3 space-y-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="pickup_mode" value="self_drop" checked={selfDrop} onChange={(e) => setSelfDrop(e.target.checked)} className="size-5 accent-brand-600" />
            I&apos;ll drop clothes at the stall myself
          </label>
          {selfDrop && <p className="-mt-2 pl-7 text-xs text-stone-500">Stall: {shop}</p>}
          <label className="flex items-center gap-2">
            <input type="checkbox" name="return_mode" value="self_collect" className="size-5 accent-brand-600" />
            I&apos;ll collect them from the stall
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="return_day" value="next" className="size-5 accent-brand-600" />
            Bring them back the next day instead
          </label>
          <input name="notes" className="input" placeholder="Note for presswala, e.g. 2 sarees, ring bell" maxLength={300} />
        </div>
      </details>

      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <SubmitButton className="btn-primary w-full py-4 text-base" pendingText="Booking…">Book pickup</SubmitButton>
      <p className="text-center text-xs text-stone-500">No need to count clothes. Your presswala counts them at pickup.</p>
    </form>
  )
}
