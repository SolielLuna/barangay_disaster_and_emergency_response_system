// Cartoon rescuer drawn in SVG (hard hat, hi-vis vest, rescue backpack, radio).
// It faces right by default; "facingLeft" mirrors it. All motion is done with CSS (see login-rescue.css).
export default function RescuerCharacter({ walking = false, waving = false, facingLeft = false }) {
  const cls = ['rs-svg', walking && 'walking', waving && 'waving', facingLeft && 'flip'].filter(Boolean).join(' ')
  const skin = '#f1c9a0'
  const navy = '#1b2a4a'

  return (
    <svg className={cls} viewBox="0 0 100 172" aria-hidden="true" focusable="false">
      <ellipse cx="50" cy="168" rx="30" ry="4" fill="rgba(0,0,0,0.35)" />

      <g className="rs-body">
        {/* back arm + back leg */}
        <g className="rs-arm-b">
          <rect x="33" y="70" width="10" height="36" rx="5" fill={navy} />
          <circle cx="38" cy="108" r="5" fill={skin} />
        </g>
        <g className="rs-leg-b">
          <rect x="38" y="118" width="12" height="44" rx="5" fill="#26365a" />
          <rect x="36" y="156" width="20" height="11" rx="5" fill="#111827" />
        </g>

        {/* rescue backpack with a white cross */}
        <rect x="18" y="72" width="18" height="40" rx="6" fill="#d32f2f" />
        <rect x="24" y="84" width="6" height="18" fill="#fff" />
        <rect x="21" y="90" width="12" height="6" fill="#fff" />

        {/* neck, torso, hi-vis vest */}
        <rect x="45" y="60" width="10" height="12" fill="#e0b48a" />
        <rect x="32" y="66" width="36" height="58" rx="9" fill={navy} />
        <rect x="34" y="68" width="32" height="54" rx="7" fill="#ff7a00" />
        <rect x="49" y="68" width="2" height="54" fill="#c2410c" />
        <rect x="34" y="88" width="32" height="5" fill="#f1f5f9" />
        <rect x="34" y="104" width="32" height="5" fill="#f1f5f9" />

        {/* shoulder radio */}
        <rect x="56" y="71" width="7" height="12" rx="2" fill="#0f172a" />
        <rect x="58.5" y="64" width="1.8" height="8" fill="#0f172a" />

        {/* head */}
        <circle cx="36" cy="54" r="3.5" fill="#e0b48a" />
        <circle cx="50" cy="52" r="15" fill={skin} />
        <circle cx="57" cy="54" r="1.8" fill="#1f2937" />
        <path d="M55 60 Q59 63 62 59" stroke="#9a3412" fill="none" strokeWidth="1.6" strokeLinecap="round" />

        {/* hard hat */}
        <path d="M33 42 Q33 16 50 16 Q67 16 67 42 Z" fill="#e53935" />
        <rect x="47" y="16" width="6" height="26" fill="#ffcdd2" opacity="0.85" />
        <rect x="29" y="40" width="48" height="6" rx="3" fill="#b71c1c" />

        {/* front leg + front arm */}
        <g className="rs-leg-f">
          <rect x="50" y="118" width="12" height="44" rx="5" fill="#2b3d66" />
          <rect x="48" y="156" width="22" height="11" rx="5" fill="#0b1220" />
        </g>
        <g className="rs-arm-f">
          <rect x="57" y="70" width="10" height="36" rx="5" fill={navy} />
          <circle cx="62" cy="108" r="5" fill={skin} />
        </g>
      </g>
    </svg>
  )
}