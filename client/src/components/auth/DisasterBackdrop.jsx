import RescuerCharacter from './RescuerCharacter.jsx'
import '../../styles/login-rescue.css'
import '../../styles/disaster-backdrop.css'

// Typhoon rain: fixed pseudo-random values so the drops look scattered but never change between renders.
const DROPS = Array.from({ length: 80 }, (_, i) => ({
  left: ((i * 37) % 130) - 15,
  delay: -(((i * 13) % 20) / 10),
  dur: 0.55 + ((i * 7) % 6) / 10,
}))

// Houses along the flooded street: [x, width, height]
const HOUSES = [
  [30, 110, 70], [190, 90, 60], [330, 130, 110], [500, 100, 75],
  [640, 120, 95], [800, 90, 60], [900, 130, 100],
]

// A long wavy line used for the flood water surface (the pattern repeats, so it can scroll forever).
const WAVE =
  'M0 40 Q75 0 150 40' +
  Array.from({ length: 15 }, (_, i) => ` T${300 + i * 150} 40`).join('') +
  ' V90 H0 Z'

function Wave({ className }) {
  return (
    <svg className={`dz-wave ${className}`} viewBox="0 0 2400 90" preserveAspectRatio="none" aria-hidden="true">
      <path d={WAVE} />
    </svg>
  )
}

// Background for the Login and Register pages: a flooded barangay during a typhoon,
// with a rescuer running through the water.
export default function DisasterBackdrop() {
  return (
    <div className="dz" aria-hidden="true">
      <div className="dz-cloud dz-cloud--1" />
      <div className="dz-cloud dz-cloud--2" />
      <div className="dz-cloud dz-cloud--3" />

      <svg className="dz-houses" viewBox="0 0 1200 240" preserveAspectRatio="xMidYMax slice">
        <g fill="#08121f">
          {HOUSES.map(([x, w, h]) => (
            <g key={x}>
              <rect x={x} y={240 - h} width={w} height={h} />
              <polygon points={`${x - 8},${240 - h} ${x + w / 2},${240 - h - 34} ${x + w + 8},${240 - h}`} />
              <rect x={x + w / 2 - 8} y={240 - h + h * 0.3} width="16" height="16" fill="#f5c451" opacity="0.8" />
            </g>
          ))}
        </g>
        <g className="dz-palm">
          <path d="M1090 240 Q1100 150 1070 90" stroke="#08121f" strokeWidth="9" fill="none" />
          <g stroke="#08121f" strokeWidth="5" fill="none" strokeLinecap="round">
            <path d="M1070 90 Q1030 70 1000 100" />
            <path d="M1070 90 Q1040 50 1010 55" />
            <path d="M1070 90 Q1075 45 1105 40" />
            <path d="M1070 90 Q1110 65 1140 85" />
            <path d="M1070 90 Q1105 95 1125 125" />
          </g>
        </g>
      </svg>

      <div className="dz-water dz-water--back">
        <Wave className="dz-wave--back" />
      </div>

      <div className="dz-runner">
        <div className="dz-runner__bob">
          <RescuerCharacter walking />
        </div>
      </div>

      <div className="dz-water dz-water--front">
        <Wave className="dz-wave--front" />
      </div>

      <div className="dz-rain">
        {DROPS.map((d, i) => (
          <i key={i} style={{ left: `${d.left}%`, animationDuration: `${d.dur}s`, animationDelay: `${d.delay}s` }} />
        ))}
      </div>
      <div className="dz-flash" />
    </div>
  )
}