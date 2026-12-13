import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="card empty">
      <Compass size={36} />
      <h1>Page not found</h1>
      <p>This page does not exist.</p>
      <Link to="/" className="btn">Back to dashboard</Link>
    </div>
  )
}