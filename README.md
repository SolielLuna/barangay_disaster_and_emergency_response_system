# BDRS

**BDRS** (Barangay Disaster and Emergency Response System)

A hazard reporting, evacuation map, and emergency response system for **Brgy. Sabang, Danao City, Cebu** (the barangay where CTU Danao Campus is located).

Residents report hazards with their location. Barangay officers verify the reports, assign responders, and publish alerts. Responders follow real road routes to the incident while everyone watches the progress on a map.

![Dashboard](docs/screenshots/02-dashboard.png)

## What it does

- **Hazard reporting:** a resident reports a flood, fire, landslide, earthquake, road accident, or other hazard with a description, urgency, photo, and location (device GPS or a tap on the map). Only locations inside Brgy. Sabang are accepted.
- **Evacuation map:** an OpenStreetMap map locked to the barangay boundary. It shows hazard zones by severity, evacuation centers with capacity and Available / Nearly Full / Full status, reported incidents, responders, and walking routes that follow real roads.
- **Live incident tracking:** every report moves through Reported, Verified, Assigned, En Route, On Scene, Resolved. An officer verifies and assigns. The assigned responder then confirms each step: accepts the assignment, starts En Route, confirms arrival, and confirms the incident is resolved. Officers see each confirmation. The responder travels along a real road route.
- **Register and sign in:** residents create their own account on the Register page (it is always a Resident account). Officers, Responders, and Admins are created by an Admin.
- **Role-based access:** Admin, Officer, Responder, and Resident each see and do different things. The server checks permissions on every request.
- **Alerts and broadcasts:** four alert levels (GREEN, YELLOW, ORANGE, RED) and announcements.
- **Management screens:** Admins and Officers manage evacuation centers, hazard zones, and users.

## Technologies used

| Part | Technology |
|---|---|
| Front end | React 18, Vite, React Router, CSS (Flexbox and Grid) |
| Maps | Leaflet, React-Leaflet, OpenStreetMap tiles |
| Back end | Node.js, Express |
| Database | MySQL 8 (mysql2) |
| Security | JWT login tokens, scrypt password hashing, role permissions stored in the database |
| Road routes | OpenStreetMap-based routing services (FOSSGIS, OSRM) |

## Emerging technology

1. **Web mapping with geolocation (GIS).** The map uses Leaflet and OpenStreetMap, the browser Geolocation API for the user's position, and the barangay boundary polygon from OpenStreetMap. The boundary keeps reports inside the barangay and shades everything outside it. This helps residents report exactly where a hazard is, and helps officers see all reports in one place.
2. **Road routing and live GPS tracking.** When a responder is dispatched, the server asks a routing engine for the fastest road route from the responder's position to the incident. The responder's phone or laptop then sends its real GPS position to the server every 3 seconds, and officers and residents see the marker move on the map.

How tracking works: the route comes from a real routing service. A responder who presses **Share live location** on the Tracking page sends real GPS from the device (browser Geolocation API), and everyone sees that position, the distance left, and the ETA. If a responder is not sharing GPS (or the GPS stops for 15 seconds), the server **simulates** the movement along the same road route, so the system can still be demonstrated indoors. The page always says whether a position is *Live GPS* or *Simulated*. Live GPS needs HTTPS or `localhost`, and the page must stay open on the responder's device.

## How to run it

You need Node.js 18 or newer and MySQL 8.

1. **Create the database.** Open `database/schema.sql` in MySQL Workbench and run it (lightning bolt), or in a terminal: `mysql -u root -p < database/schema.sql`. This creates the database, the tables, and the starting data.
2. **Start the server.**
   ```
   cd server
   npm install
   ```
   Copy `server/.env.example` to a new file named `server/.env` and put your MySQL password in `DB_PASSWORD` (and any long random text in `JWT_SECRET`). Then:
   ```
   npm run dev
   ```
   You should see "BDRS server running at http://localhost:4000". Leave it running.
3. **Start the website** in a second terminal:
   ```
   cd client
   npm install
   npm run dev
   ```
   Open the address it prints (usually http://localhost:5173).

Internet is needed for the map tiles and the road routes.

### Demo accounts (password for all: `demo123`)

| Role | Email |
|---|---|
| Resident | resident@sabang.demo |
| Responder | responder@sabang.demo |
| Officer | officer@sabang.demo |
| Admin | admin@sabang.demo |

## Screenshots

| | |
|---|---|
| ![Login](docs/screenshots/01-login.png) | ![Report form](docs/screenshots/03-report-form.png) |
| ![Incidents](docs/screenshots/04-incidents.png) | ![Edit and delete](docs/screenshots/05-edit-delete.png) |
| ![Evacuation map](docs/screenshots/06-evacuation-map.png) | ![Live tracking](docs/screenshots/07-live-tracking.png) |
| ![Alerts](docs/screenshots/08-alerts.png) | ![Mobile](docs/screenshots/09-mobile.png) |

## Demo script (create, view, edit, delete, emerging tech)

1. Sign in as **Resident**. Report a hazard: tap the map inside the boundary, fill the form, submit (create).
2. Open **Incidents** to see it, search for it, then **Edit** it and **Delete** a second test report with the confirmation window (view, update, delete).
3. Sign in as **Officer**. Open **Live Tracking**: Verify the report and assign a responder. Then sign in as **Responder** (use a second browser window, or a private window): Accept the assignment, Start En Route, and watch the responder follow the road route (emerging tech). Use the 5x or 10x speed to finish faster. When the trip ends, press Confirm arrival, then Confirm incident resolved. The Officer's dashboard shows each confirmation.
4. As **Resident**, open **Evacuation Map**, set your location, and choose "Walking route here" on an evacuation center.
5. As **Officer**, change the alert level on **Alerts** and publish a broadcast.

## Project structure

```
bdrs/
├── client/            React website (Vite)
│   └── src/
│       ├── api/           talking to the server
│       ├── components/    reusable parts (layout, common, incidents, map, alerts, shelters, ...)
│       ├── config/        fixed choices and the menu
│       ├── context/       shared data (login, incidents, alerts, shelters, barangay)
│       ├── hooks/         useApi
│       ├── pages/         one file per screen
│       ├── styles/        base, features, responsive CSS
│       └── utils/         small helpers
├── server/            Node + Express API
│   └── src/
│       ├── config/        database connection
│       ├── middleware/    login check, permissions, errors
│       ├── routes/        one file per group of endpoints
│       ├── services/      routing, boundary, simulation, passwords, incident helpers
│       └── utils/
├── database/          schema.sql (tables and starting data)
└── docs/              ERD and business rules, Git guide, screenshots
```

## API summary

| Area | Endpoints |
|---|---|
| Login and register | `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me` |
| Incidents (main table) | `GET /api/incidents`, `GET /api/incidents/:ref`, `POST /api/incidents`, `PUT /api/incidents/:ref`, `DELETE /api/incidents/:ref` |
| Incident steps | `POST /api/incidents/:ref/verify`, `/assign`, `/dispatch`, `/on-scene`, `/resolve`, `GET /api/incidents/:ref/route` |
| Responders | `GET /api/responders`, `PATCH /api/responders/:id/availability`, `PUT/DELETE /api/responders/:id/location` (live GPS), `GET/PUT /api/simulation` |
| Map | `GET /api/barangay`, `GET /api/route`, shelters and hazard zones (`GET`, `GET :id`, `POST`, `PUT`, `DELETE`) |
| Alerts | `GET /api/alert`, `POST /api/alert`, `GET /api/alert-levels`, broadcasts (`GET`, `POST`, `DELETE`) |
| Users | users (`GET`, `POST`, `PATCH`, `DELETE`), `GET /api/permissions` |

Status codes used: 200, 201, 204 (deletes), 400 (invalid data, with a message), 401, 403, 404, 409, 429, 503, 500.

## Course requirements checklist

| Requirement | Where |
|---|---|
| ERD with 3+ tables, primary keys, foreign keys | `docs/ERD.md` and the diagram `docs/ERD.png` (16 tables) |
| `schema.sql` with database, tables, sample data | `database/schema.sql` |
| Full CRUD on the main table | `server/src/routes/incidents.js` |
| A query with a JOIN | incidents with hazard types and statuses (`server/src/services/incidents.js`) and others |
| Validation with 400 and clear messages | `parseIncidentInput` and every route |
| Secrets in `.env`, `.env` in `.gitignore` | `server/.env.example`, `.gitignore` |
| Components with props, state, `useEffect` | `client/src/components`, `hooks/useApi.js` |
| Form to add and edit, with error messages | `components/incidents/IncidentForm.jsx` |
| Delete with confirmation | `components/common/ConfirmDialog.jsx` |
| Loading, error, and nothing-found messages | `components/common/States.jsx` |
| Search or filter | incident filters, shelters search |
| Responsive design | `client/src/styles/responsive.css` |
| Emerging technology | maps, geolocation, road routing (see above) |

## Notes and limits

- Live GPS works only while the responder's page is open and the device has signal. Without GPS, the responder's movement is simulated along the real road route.
- The evacuation center positions are approximate. Confirm them in the app (Evacuation Centers, Edit, tap the map).
- Emergency numbers marked "Not yet added" must be filled in by an Admin with the barangay's real numbers.
- There are no SMS or push notifications.
- Before real use: a strong `JWT_SECRET`, a dedicated MySQL user (not `root`), and HTTPS.