'use client'
import Link from 'next/link'
import { useActionState } from 'react'
import { bookPickup } from '@/app/actions/customer'
import { SubmitButton } from './SubmitButton'

/** The one-tap booking: everything is pre-chosen, the customer only confirms. */
export function QuickBook({ date, slot, returnSlot, dayLabel, slotLabel, returnLabel, hint }: {
  date: string; slot: string; returnSlot: string; dayLabel: string; slotLabel: string; returnLabel: string; hint?: string
}) {
  const [state, action] = useActionState(bookPickup, undefined)
  return (
    <form action={action}>
      <input type="hidden" name="service_date" value={date} />
      <input type="hidden" name="pickup_slot" value={slot} />
      <input type="hidden" name="return_slot" value={returnSlot} />
      <SubmitButton className="btn w-full flex-col gap-0 bg-white py-4 text-brand-700 shadow-sm hover:bg-brand-50" pendingText="Booking…">
        <span className="text-lg font-bold">Book pickup</span>
        <span className="text-sm font-medium">{dayLabel}, {slotLabel}</span>
      </SubmitButton>
      <p className="mt-2 text-center text-sm text-white/90">
        Clothes back {returnLabel}{hint ? ` · ${hint}` : ''}
      </p>
      <p className="mt-1 text-center">
        <Link href="/c/book" className="text-sm font-semibold text-white underline underline-offset-2">Choose another time</Link>
      </p>
      {state?.error && <p className="mt-2 rounded-lg bg-white/95 px-3 py-2 text-sm text-red-700">{state.error}</p>}
    </form>
  )
}
