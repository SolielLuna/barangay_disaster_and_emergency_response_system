import path from 'path'
import { fileURLToPath } from 'url'

// An error with an HTTP status code and a message the user can read.
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Lets route functions use async/await and passes errors to the error handler.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

export const UPLOAD_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads')

export const ROLE_LABELS = { ADMIN: 'Admin', OFFICER: 'Officer', RESPONDER: 'Responder', RESIDENT: 'Resident' }

// Whole-number id from a URL or body, or null.
export const toId = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

export const text = (v) => (typeof v === 'string' ? v.trim() : '')

export const validCoords = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180