import { AlertCircle, Inbox } from 'lucide-react'

// The three messages every list needs: loading, error, and nothing found.
export function LoadingState({ text = 'Loading...' }) {
  return (
    <div className="state" role="status">
      <div className="spinner" />
      <p>{text}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="state state--error" role="alert">
      <AlertCircle size={32} />
      <h3>Something went wrong</h3>
      <p>{message}</p>
      {onRetry && <button className="btn btn--sm btn--ghost" style={{ width: 'auto' }} onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function EmptyState({ title = 'Nothing found', text, children }) {
  return (
    <div className="state">
      <Inbox size={32} />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  )
}