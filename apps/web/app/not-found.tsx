import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="empty" style={{ margin: 'auto' }}>
      <p>There’s no page here.</p>
      <p className="gap">
        <Link className="btn" href="/home">
          Open Kakite
        </Link>
      </p>
    </main>
  )
}
