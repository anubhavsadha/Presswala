import { redirect } from 'next/navigation'

// Profile now lives in Account.
export default function Profile() {
  redirect('/c/account?edit=1')
}
