'use client'
import { useActionState } from 'react'
import { resetPassword } from '@/app/actions/admin'
import { SubmitButton } from './SubmitButton'

/** Admin helper for "I forgot my password": shows a new 6-digit password to read out. */
export function ResetPassword({ userId, phone }: { userId: number; phone: string }) {
  const [state, action] = useActionState(resetPassword, undefined)
  if (state?.ok) {
    return (
      <a href={`https://wa.me/91${phone}?text=${encodeURIComponent(`Your new Istrify password is ${state.ok}. Log in at istrify.in and change it in Account.`)}`}
        target="_blank" rel="noreferrer" className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
        New password: {state.ok} · WhatsApp it →
      </a>
    )
  }
  return (
    <form action={action}>
      <input type="hidden" name="user_id" value={userId} />
      <SubmitButton className="btn-ghost px-2 py-1 text-xs" pendingText="…">Reset password</SubmitButton>
      {state?.error && <span className="text-xs text-red-600">{state.error}</span>}
    </form>
  )
}
