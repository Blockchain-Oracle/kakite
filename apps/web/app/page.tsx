import { redirect } from 'next/navigation'

/** The website goes here (piece 40). Until then the address opens the app. */
export default function Page() {
  redirect('/home')
}
