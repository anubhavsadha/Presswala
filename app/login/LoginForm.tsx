'use client'
import { useActionState } from 'react'
import { login } from '@/app/actions/auth'
import { PasswordInput } from '@/components/PasswordInput'
import { SubmitButton } from '@/components/SubmitButton'

export function LoginForm({ support }: { support?: string }) {
  const [state, action] = useActionState(login, undefined)
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label" htmlFor="phone">Mobile number</label>
        <input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel" required className="input" placeholder="98100 12345" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <PasswordInput autoComplete="current-password" />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <SubmitButton className="btn-primary w-full py-3 text-base" pendingText="Logging in…">Log in</SubmitButton>
      <p className="text-center text-xs text-stone-500">
        Forgot your password?{' '}
        {support ? (
          <a href={`https://wa.me/91${support}?text=${encodeURIComponent('Hi Istrify, please reset my password.')}`} className="font-semibold text-brand-700">
            WhatsApp {support}
          </a>
        ) : 'Message Istrify'}{' '}
        and we&apos;ll reset it in a minute.
      </p>
    </form>
  )
}
