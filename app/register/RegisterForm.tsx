'use client'
import { useActionState, useState } from 'react'
import { registerCustomer, registerPresswala } from '@/app/actions/auth'
import { PasswordInput } from '@/components/PasswordInput'
import { SubmitButton } from '@/components/SubmitButton'

type Area = { id: number; name: string; locality: string }

/** One short screen. Everything else (location pin, UPI, rates) can be added later. */
export function RegisterForm({ role, areas }: { role: 'customer' | 'presswala'; areas: Area[] }) {
  const [state, action] = useActionState(role === 'presswala' ? registerPresswala : registerCustomer, undefined)
  const [filter, setFilter] = useState('')
  const shown = areas.filter((a) => `${a.name} ${a.locality}`.toLowerCase().includes(filter.toLowerCase()))

  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input id="name" name="name" required className="input" autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="phone">Mobile number</label>
        <input id="phone" name="phone" type="tel" inputMode="numeric" required className="input" placeholder="98100 12345" autoComplete="tel" />
      </div>
      <div>
        <label className="label" htmlFor="password">Make a password <span className="font-normal text-stone-500">(6+ characters)</span></label>
        <PasswordInput autoComplete="new-password" minLength={6} />
      </div>

      {role === 'customer' ? (
        <>
          <div>
            <label className="label" htmlFor="area_id">Society or sector</label>
            <select id="area_id" name="area_id" required className="input" defaultValue="">
              <option value="" disabled>Select yours…</option>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.name}{a.locality && ` (${a.locality})`}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="address">House / flat number</label>
            <input id="address" name="address" required className="input" placeholder="e.g. B-1204 or House 56" />
          </div>
        </>
      ) : (
        <fieldset>
          <legend className="label">Where do you work? <span className="font-normal text-stone-500">(tick all)</span></legend>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search society or sector" className="input mb-2 py-2 text-sm" />
          <div className="max-h-60 space-y-1 overflow-y-auto rounded-xl border border-stone-200 p-2">
            {areas.map((a) => (
              <label key={a.id} className={`flex items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-stone-50 ${shown.includes(a) ? '' : 'hidden'}`}>
                <input type="checkbox" name="area_ids" value={a.id} className="size-5 accent-brand-600" />
                <span>{a.name}{a.locality && <span className="text-stone-400"> · {a.locality}</span>}</span>
              </label>
            ))}
            {shown.length === 0 && <p className="px-2 py-2 text-sm text-stone-500">Not in the list? Call Istrify and we&apos;ll add it.</p>}
          </div>
        </fieldset>
      )}

      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <SubmitButton className="btn-primary w-full py-3 text-base" pendingText="Creating account…">
        {role === 'customer' ? 'Create account' : 'Join Istrify'}
      </SubmitButton>
      {role === 'presswala' && (
        <p className="text-center text-xs text-stone-500">Istrify calls you to verify, usually the same day. Then homes near you can book you.</p>
      )}
    </form>
  )
}
