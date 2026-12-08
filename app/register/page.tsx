import Link from 'next/link'
import { AuthFrame } from '@/components/AuthFrame'
import { listAreas } from '@/lib/data'
import { RegisterForm } from './RegisterForm'

export const metadata = { title: 'Sign up' }

export default async function RegisterPage({ searchParams }: PageProps<'/register'>) {
  const { as } = await searchParams
  const role = as === 'presswala' ? 'presswala' : 'customer'
  const areas = await listAreas()
  return (
    <AuthFrame
      title={role === 'presswala' ? 'Join as a presswala' : 'Get your clothes ironed'}
      subtitle={role === 'presswala' ? 'प्रेसवाला रजिस्ट्रेशन · 30 seconds' : '30 seconds. We link you to the presswala in your society.'}
    >
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 text-sm font-semibold">
        <Link href="/register" className={`rounded-lg py-2 text-center ${role === 'customer' ? 'bg-white shadow-sm' : 'text-stone-500'}`}>I need ironing</Link>
        <Link href="/register?as=presswala" className={`rounded-lg py-2 text-center ${role === 'presswala' ? 'bg-white shadow-sm' : 'text-stone-500'}`}>I am a presswala</Link>
      </div>
      <RegisterForm key={role} role={role} areas={areas.map((a) => ({ id: a.id, name: a.name, locality: a.locality }))} />
      <p className="mt-4 text-center text-sm text-stone-600">
        Already registered? <Link href="/login" className="font-semibold text-brand-700">Log in</Link>
      </p>
    </AuthFrame>
  )
}
