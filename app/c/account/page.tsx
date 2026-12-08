import Link from 'next/link'
import { redirect } from 'next/navigation'
import { logout } from '@/app/actions/auth'
import { PasswordForm } from '@/components/PasswordForm'
import { Card, Notice, PageHeader } from '@/components/ui'
import { requireRole } from '@/lib/auth'
import { getHousehold, getPresswala, listAreas } from '@/lib/data'
import { ProfileForm } from '../profile/ProfileForm'

export const metadata = { title: 'Account' }

export default async function Account({ searchParams }: PageProps<'/c/account'>) {
  const s = await requireRole('customer')
  const q = await searchParams
  const h = await getHousehold(s.uid)
  if (!h) redirect('/login')
  const [areas, pw] = await Promise.all([listAreas(), h.presswala_id ? getPresswala(h.presswala_id) : null])

  return (
    <div className="space-y-4">
      <PageHeader title="Account" subtitle={`+91 ${h.phone}`} />
      {q.changed && <Notice tone="green">✓ Presswala changed.</Notice>}
      {q.moved && <Notice tone="green">✓ Address saved. {pw ? `${pw.name} serves your new area.` : 'No presswala serves your new area yet.'}</Notice>}
      {q.error && <Notice tone="red">That presswala is no longer available. Pick another.</Notice>}

      <Card>
        <div className="text-xs font-medium uppercase text-stone-500">Your presswala</div>
        {pw ? (
          <div className="mt-1 flex items-center justify-between gap-3">
            <div>
              <div className="font-semibold">{pw.name}</div>
              <div className="text-sm text-stone-500">{pw.shop_address || pw.shop_name}</div>
            </div>
            <div className="flex gap-2">
              <a href={`tel:${pw.phone}`} className="btn-secondary px-3 py-1.5 text-sm">Call</a>
              <Link href="/c/presswala" className="btn-ghost px-3 py-1.5 text-sm">Change</Link>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-sm text-stone-600">None in {h.area_name} yet. You&apos;ll be linked automatically when one joins.</p>
        )}
      </Card>

      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        <Link href="/c/khata" className="card p-3 hover:border-brand-200">📒<div className="mt-1 font-medium">Payments</div></Link>
        <Link href="/c/schedule" className="card p-3 hover:border-brand-200">🔁<div className="mt-1 font-medium">Weekly</div></Link>
        <Link href="/c/plans" className="card p-3 hover:border-brand-200">💳<div className="mt-1 font-medium">Plans</div></Link>
      </div>

      <details className="card" open={!!q.edit}>
        <summary className="cursor-pointer font-semibold">Name & address</summary>
        <div className="mt-3">
          <ProfileForm household={{ name: h.name, area_id: h.area_id, address: h.address, landmark: h.landmark, lat: h.lat, lng: h.lng }}
            areas={areas.map((a) => ({ id: a.id, name: a.name }))} />
        </div>
      </details>

      <PasswordForm />

      <form action={logout}>
        <button className="btn-ghost w-full text-stone-500">Log out</button>
      </form>
    </div>
  )
}
