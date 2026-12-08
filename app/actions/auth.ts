'use server'
import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { sql } from '@/lib/db'
import { endSession, getSession, normalizePhone, startSession } from '@/lib/auth'
import { autoAssignPresswala } from '@/lib/data'
import { HOME_FOR_ROLE, type Role } from '@/lib/session'
import defaultPrices from '@/db/default-prices.json'
import { num, str } from './util'

export type FormState = { error?: string; ok?: string } | undefined

// Slows down password guessing. Per server instance; put a shared store (e.g. Redis) in front when scaling out.
const attempts = new Map<string, { n: number; until: number }>()

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const phone = normalizePhone(str(fd, 'phone'))
  const password = str(fd, 'password')
  if (!phone || !password) return { error: 'Enter your 10-digit mobile number and password.' }

  const a = attempts.get(phone)
  if (a && a.until > Date.now()) return { error: 'Too many attempts. Try again in a few minutes.' }

  const [u] = await sql<{ id: number; role: Role; name: string; password_hash: string; active: boolean }[]>`
    SELECT id, role, name, password_hash, active FROM users WHERE phone = ${phone}`
  if (!u || !(await bcrypt.compare(password, u.password_hash))) {
    const n = (a?.n ?? 0) + 1
    attempts.set(phone, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 })
    return { error: 'Wrong mobile number or password.' }
  }
  if (!u.active) return { error: 'This account has been deactivated. Contact support.' }
  attempts.delete(phone)
  await startSession({ uid: u.id, role: u.role, name: u.name })
  redirect(HOME_FOR_ROLE[u.role])
}

function validateBasics(fd: FormData) {
  const name = str(fd, 'name')
  const phone = normalizePhone(str(fd, 'phone'))
  const password = str(fd, 'password')
  if (name.length < 2) return { error: 'Please enter your name.' } as const
  if (!phone) return { error: 'Enter a valid 10-digit Indian mobile number.' } as const
  if (password.length < 6) return { error: 'Password must be at least 6 characters.' } as const
  return { name, phone, password } as const
}

export async function registerCustomer(_: FormState, fd: FormData): Promise<FormState> {
  const b = validateBasics(fd)
  if ('error' in b) return b
  const areaId = num(fd, 'area_id')
  const address = str(fd, 'address')
  if (!areaId) return { error: 'Choose your society or sector.' }
  if (address.length < 1) return { error: 'Enter your house or flat number.' }
  const [area] = await sql`SELECT id FROM areas WHERE id = ${areaId} AND active`
  if (!area) return { error: 'Choose your sector / society.' }

  const hash = await bcrypt.hash(b.password, 10)
  let uid: number
  try {
    uid = await sql.begin(async (tx) => {
      const [u] = await tx<{ id: number }[]>`
        INSERT INTO users (role, name, phone, password_hash) VALUES ('customer', ${b.name}, ${b.phone}, ${hash})
        RETURNING id`
      await tx`
        INSERT INTO households (user_id, area_id, address, landmark, lat, lng)
        VALUES (${u.id}, ${areaId}, ${address}, ${str(fd, 'landmark')}, ${num(fd, 'lat')}, ${num(fd, 'lng')})`
      return u.id
    })
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return { error: 'This mobile number is already registered. Log in instead.' }
    throw e
  }
  // No "choose a presswala" step: the best one for the area is linked straight away
  // (changeable later in Account). If none serves the area yet, the home screen says so.
  await autoAssignPresswala(uid, areaId, num(fd, 'lat') != null ? { lat: num(fd, 'lat')!, lng: num(fd, 'lng')! } : null)
  await startSession({ uid, role: 'customer', name: b.name })
  redirect('/c')
}

export async function registerPresswala(_: FormState, fd: FormData): Promise<FormState> {
  const b = validateBasics(fd)
  if ('error' in b) return b
  const shop = str(fd, 'shop_name') || `${b.name.split(' ')[0]}'s Press`
  const areaIds = fd.getAll('area_ids').map(Number).filter(Boolean)
  if (!areaIds.length) return { error: 'Tick at least one society or sector where you work.' }

  const hash = await bcrypt.hash(b.password, 10)
  let uid: number
  try {
    uid = await sql.begin(async (tx) => {
      const [u] = await tx<{ id: number }[]>`
        INSERT INTO users (role, name, phone, password_hash) VALUES ('presswala', ${b.name}, ${b.phone}, ${hash})
        RETURNING id`
      await tx`
        INSERT INTO presswalas (user_id, shop_name, shop_address, upi_id, lat, lng)
        VALUES (${u.id}, ${shop}, ${str(fd, 'shop_address')}, ${str(fd, 'upi_id')}, ${num(fd, 'lat')}, ${num(fd, 'lng')})`
      await tx`
        INSERT INTO presswala_areas (presswala_id, area_id)
        SELECT ${u.id}, id FROM areas WHERE id = ANY(${areaIds}::bigint[]) AND active`
      for (const [i, it] of defaultPrices.entries()) {
        await tx`
          INSERT INTO price_items (presswala_id, code, name, price, is_regular, sort_order)
          VALUES (${u.id}, ${it.code}, ${it.name}, ${it.price}, ${it.is_regular}, ${i})`
      }
      return u.id
    })
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return { error: 'This mobile number is already registered. Log in instead.' }
    throw e
  }
  await startSession({ uid, role: 'presswala', name: b.name })
  redirect('/p')
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const s = await getSession()
  if (!s) redirect('/login')
  const current = str(fd, 'current')
  const next = str(fd, 'next')
  if (next.length < 6) return { error: 'New password must be at least 6 characters.' }
  const [u] = await sql<{ password_hash: string }[]>`SELECT password_hash FROM users WHERE id = ${s.uid}`
  if (!u || !(await bcrypt.compare(current, u.password_hash))) return { error: 'Current password is wrong.' }
  await sql`UPDATE users SET password_hash = ${await bcrypt.hash(next, 10)} WHERE id = ${s.uid}`
  return { ok: 'Password changed.' }
}

export async function logout() {
  await endSession()
  redirect('/login')
}
