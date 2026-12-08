'use client'
import { useState } from 'react'

export function PasswordInput({ id = 'password', name = 'password', autoComplete, minLength }: {
  id?: string; name?: string; autoComplete: string; minLength?: number
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} name={name} type={show ? 'text' : 'password'} required minLength={minLength}
        autoComplete={autoComplete} className="input pr-16" />
      <button type="button" onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-2 text-xs font-semibold text-stone-500 hover:bg-stone-100">
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}
