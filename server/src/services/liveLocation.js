// LIVE GPS from a responder's phone or laptop.
// A responder's browser sends its position every few seconds. While fresh positions keep arriving,
// that responder counts as "live" and the movement simulation leaves them alone.
// When the positions stop (sharing turned off, phone offline), the simulation takes over again.
const LIVE_MS = 15000
const lastSeen = new Map()

export const markLive = (responderId) => lastSeen.set(responderId, Date.now())
export const stopLive = (responderId) => lastSeen.delete(responderId)
export const isLive = (responderId) => Date.now() - (lastSeen.get(responderId) || 0) < LIVE_MS
