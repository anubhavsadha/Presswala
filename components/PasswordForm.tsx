'use client'
import { useActionState } from 'react'
import { changePassword } from '@/app/actions/auth'
import { SubmitButton } from './SubmitButton'

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, undefined)
  return (
    <details className="card">
      <summary className="cursor-pointer font-semibold">Change password</summary>
      <form action={action} className="mt-3 space-y-3">
        <input name="current" type="password" required placeholder="Current password" className="input" autoComplete="current-password" />
        <input name="next" type="password" required minLength={6} placeholder="New password (6+ characters)" className="input" autoComplete="new-password" />
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-emerald-700">✓ {state.ok}</p>}
        <SubmitButton className="btn-secondary w-full">Save new password</SubmitButton>
      </form>
    </details>
  )
}
