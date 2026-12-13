import { createPortal } from 'react-dom'

// A window on top of the page. Props: title, onClose, children.
export default function Modal({ title, onClose, children }) {
  // Rendered directly in <body> so nothing on the page behind can stack over it.
  return createPortal(
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal modal--wide">
        <div className="shelters__row">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">&times;</button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}