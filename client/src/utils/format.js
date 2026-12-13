// The place text of an incident, or its coordinates when no landmark was typed.
export const placeLabel = (i) => i.place || `Pinned location (${i.lat.toFixed(4)}, ${i.lng.toFixed(4)})`

// A phone entry can be dialed only if it contains digits.
export const isDialable = (phone) => /\d{3,}/.test(phone)