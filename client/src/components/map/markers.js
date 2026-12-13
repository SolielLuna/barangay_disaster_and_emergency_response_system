import L from 'leaflet'

// A round colored marker with a letter. (Avoids Leaflet's default image icons.)
export const pin = (color, label, extra = '') =>
  L.divIcon({
    className: '',
    html: `<div class="mk ${extra}" style="background:${color}">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })