const SECTIONS = [
  { title: 'When you are assigned', steps: ['Open Live Tracking and read the incident type, location, and urgency.', 'Press Accept assignment so the officer knows you are taking the job. Press Decline if you cannot go.', 'Check that your radio and phone are charged and wear the required protective gear.'] },
  { title: 'On the way', steps: ['Press Start En Route when you leave base.', 'Follow the route shown on Live Tracking. Use another road if it is flooded or blocked.', 'Tell the officer if the route is unsafe.'] },
  { title: 'On scene', steps: ['Check the area is safe before approaching.', 'Help the most vulnerable people first: children, elderly, and persons with disabilities.', 'Direct families to the nearest open evacuation center.', 'When you arrive, press Confirm arrival so the officer sees you are on scene.'] },
  { title: 'After the response', steps: ['Press Confirm incident resolved only when the area is safe. The officer sees your confirmation.', 'Report anything that needs follow-up to the officer.', 'Set yourself Available again on the dashboard.'] },
]

export default function InstructionsPage() {
  return (
    <div className="stack">
      <p className="note" style={{ margin: 0 }}>General response steps. Follow the barangay's official protocol where it differs.</p>
      <div className="grid-2">
        {SECTIONS.map((s) => (
          <section className="card" key={s.title}>
            <h3 className="card__title">{s.title}</h3>
            <ul className="steps">{s.steps.map((t) => <li key={t}>{t}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  )
}