# BDRS: Business Rules and Final ERD

System: BDRS, a hazard reporting and emergency response system for **Brgy. Cotcot, Liloan, Cebu**.
Database: MySQL 8 (`database/schema.sql`). Main table: `incidents` (full CRUD).

## Figure 1.1 Entity Relationship Diagram of BDRS

![Entity Relationship Diagram of BDRS](ERD.png)

*Figure 1.1  Entity Relationship Diagram of BDRS (Brgy. Cotcot, Liloan). The editable vector version is `ERD.svg`.*

**Relationships:**

- One **role** can be given to many **users**.
- Roles and **permissions** are linked through **role_permissions** (many-to-many).
- One **user** (a responder account) can have one **responder** profile.
- One **user** (a resident) can report many **incidents**.
- One **hazard type** can classify many **incidents** and many **hazard zones**.
- One **user** (an officer or admin) can create many **hazard zones**.
- One **incident status** can be the current status of many **incidents**.
- One **incident** has many **incident_status_history** rows, each recording one **status** and the **user** who changed it.
- One **responder** can be assigned to many **incidents** over time, but works on only one unresolved incident at a time.
- One **responder** follows at most one **responder_route** at a time, and one **incident** can have many routes (the trip to it, and later the trip back).
- One **alert level** can be used by many **alert_updates** and many **broadcasts**.
- One **user** (an officer or admin) can issue many **alert_updates** and write many **broadcasts**.
- One **contact category** can group many **emergency_contacts**.
- **barangay** and **evacuation_centers** have no foreign keys: the barangay row holds the limits that every location is checked against, and evacuation centers are read on their own.

---

A ready-made diagram of the final ERD is in `docs/ERD.png` (and `docs/ERD.svg`). The Mermaid code in section 4 draws the same diagram.

## 1. Business rules

**Jurisdiction**
- BR-01: The system serves exactly one barangay (Brgy. Cotcot, Liloan). The map cannot leave its limits.
- BR-02: A report, evacuation center, or hazard zone must be located inside the barangay boundary.

**Users and roles**
- BR-03: There are four roles: Admin, Officer, Responder, Resident. Every user has exactly one role.
- BR-04: A user signs in with a unique email and a password. Passwords are stored hashed, never as plain text.
- BR-05: What a role can do is stored in the database (permissions linked to roles). The server checks it on every request.
- BR-06: Only an Admin adds users, changes roles, and deletes users. An Admin cannot change or delete their own account, and the last Admin cannot be removed.
- BR-07: A Responder account can be linked to one responder profile.
- BR-25: Anyone can register an account from the Register page. A self-registered account is always a Resident. The role is decided by the server, never by the person registering. Officer, Responder, and Admin accounts are created or promoted by an Admin on the Users page.

**Hazard reports (main table: incidents)**
- BR-08: Residents (and Admins) create reports. A report needs a hazard type, a location, and a description of at least 10 characters. Urgency is Low, Medium, High, or Critical. A photo and a landmark are optional.
- BR-09: Each report gets a unique reference number `BDRS-YEAR-NNNN` and starts as "Reported".
- BR-10: A resident may edit or delete their own report only while it is still "Reported". An Officer may edit any report that is not Resolved. Only an Admin may delete any report.
- BR-11: A Resident sees only their own reports. A Responder sees only the incidents assigned to them. Officers and Admins see all.

**Incident lifecycle and responders**
- BR-12: Statuses go in order: Reported, Verified, Assigned, En Route, On Scene, Resolved. They never go backward, with one exception: a responder who declines an assignment sends the incident back to Verified (BR-14).
- BR-13: Only an Officer or Admin verifies a report and assigns a responder (to a Verified report, using an available responder). Officers do not start, arrive at, or resolve incidents. They see the responder's confirmations.
- BR-14: The assigned responder must first accept the assignment (the time is stored in `responder_confirmed_at`), or decline it, which returns the incident to Verified so another responder can be assigned. A responder works on at most one unresolved incident at a time.
- BR-15: Only the assigned responder starts the trip (En Route). The system then gets a road route from the responder's position to the incident, and the responder moves along it (simulated). When the trip ends, the responder confirms arrival, and only then does the status become On Scene.
- BR-16: Only the assigned responder confirms the incident is resolved. This makes the responder available and sends them back to base along a road route.
- BR-17: Every status change is stored with its time (the timeline).
- BR-18: A responder can switch between available and off duty only while not working on an incident.

**Map data**
- BR-19: A hazard zone has a name, hazard type, severity (Low, Medium, High), a center, and a radius. Officers and Admins manage them.
- BR-20: An evacuation center has a name, address, location, capacity (at least 1) and occupancy (0 up to the capacity). Only Admins change them.
- BR-21: The center status is calculated: below 80% is Available, 80% to 99% is Nearly Full, 100% is Full.

**Alerts, broadcasts, contacts**
- BR-22: There is always one current alert level (GREEN, YELLOW, ORANGE, RED): the newest alert update. Officers and Admins change it.
- BR-23: Officers and Admins publish broadcasts (title 3+ characters, message 10+ characters). Only Admins delete them.
- BR-24: Emergency contacts are grouped in categories. Only Admins add, edit, or delete them. Everyone can view them.

## 2. Entities (18 tables)

| Entity | Primary key | Foreign keys | Main attributes |
|---|---|---|---|
| BARANGAY | barangay_id | none | name, municipality, province, center, limits (min/max lat/lng), boundary_geojson |
| ROLES | role_id | none | role_name (unique) |
| PERMISSIONS | permission_id | none | permission_key (unique), label |
| ROLE_PERMISSIONS | role_id + permission_id | role_id, permission_id | links roles to permissions |
| USERS | user_id | role_id | full_name, email (unique), password_hash, created_at |
| RESPONDERS | responder_id | user_id (optional, unique) | name, unit_type, is_available, home and last position |
| RESPONDER_ROUTES | responder_id | responder_id, incident_id (optional) | purpose, path_json, distance_m, duration_s, progress_m |
| HAZARD_TYPES | hazard_type_id | none | name (unique) |
| INCIDENT_STATUSES | status_id | none | name (unique), sort_order |
| **INCIDENTS** (main) | incident_id | reported_by, hazard_type_id, current_status_id, assigned_responder_id (optional) | reference_no (unique), description, urgency, latitude, longitude, location_note, photo_path, responder_confirmed_at (optional), created_at, updated_at |
| INCIDENT_STATUS_HISTORY | history_id | incident_id, status_id, changed_by (optional) | changed_at |
| HAZARD_ZONES | zone_id | hazard_type_id, created_by (optional) | name, severity, center, radius_m |
| EVACUATION_CENTERS | center_id | none | name, address, latitude, longitude, capacity, occupancy, updated_at |
| ALERT_LEVELS | level_id | none | code (unique), title, action_text, color_hex |
| ALERT_UPDATES | alert_id | level_id, issued_by | note, issued_at |
| BROADCASTS | broadcast_id | level_id, author_id | title, message, created_at |
| CONTACT_CATEGORIES | category_id | none | name (unique), icon, sort_order |
| EMERGENCY_CONTACTS | contact_id | category_id | name, role_title, phone, is_hotline |

Not stored because they are calculated: evacuation center status (BR-21), the current alert level (newest ALERT_UPDATES row), the progress and ETA of a responder (from the route), and who can see which incident (BR-11).

## 3. Relationships

| Relationship | Type | Rule |
|---|---|---|
| ROLES to USERS | one to many | BR-03 |
| ROLES to PERMISSIONS | many to many through ROLE_PERMISSIONS | BR-05 |
| USERS to RESPONDERS | one to zero-or-one | BR-07 |
| USERS to INCIDENTS (reports) | one to many | BR-08 |
| HAZARD_TYPES to INCIDENTS | one to many | BR-08 |
| HAZARD_TYPES to HAZARD_ZONES | one to many | BR-19 |
| INCIDENT_STATUSES to INCIDENTS (current) | one to many | BR-12 |
| INCIDENTS to INCIDENT_STATUS_HISTORY | one to many | BR-17 |
| INCIDENT_STATUSES to INCIDENT_STATUS_HISTORY | one to many | BR-17 |
| USERS to INCIDENT_STATUS_HISTORY (changes) | one to many | BR-17 |
| RESPONDERS to INCIDENTS (assigned) | one to many over time | BR-14 |
| RESPONDERS to RESPONDER_ROUTES | one to zero-or-one | BR-15, BR-16 |
| INCIDENTS to RESPONDER_ROUTES | one to zero-or-many | BR-15 |
| ALERT_LEVELS to ALERT_UPDATES, BROADCASTS | one to many | BR-22, BR-23 |
| USERS to ALERT_UPDATES, BROADCASTS, HAZARD_ZONES | one to many | BR-19, 22, 23 |
| CONTACT_CATEGORIES to EMERGENCY_CONTACTS | one to many | BR-24 |

BARANGAY and EVACUATION_CENTERS have no foreign keys: BARANGAY holds the limits that every location is checked against, and EVACUATION_CENTERS is read on its own.

## 4. ERD diagram (Mermaid)

Paste this into https://mermaid.live to see the diagram, then use "Actions > PNG" to export an image for your report.

```mermaid
erDiagram
  ROLES ||--o{ USERS : has
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "granted by"
  USERS ||--o| RESPONDERS : "profile of"
  USERS ||--o{ INCIDENTS : reports
  HAZARD_TYPES ||--o{ INCIDENTS : classifies
  HAZARD_TYPES ||--o{ HAZARD_ZONES : classifies
  USERS ||--o{ HAZARD_ZONES : creates
  INCIDENT_STATUSES ||--o{ INCIDENTS : "current status"
  INCIDENTS ||--|{ INCIDENT_STATUS_HISTORY : logs
  INCIDENT_STATUSES ||--o{ INCIDENT_STATUS_HISTORY : records
  USERS ||--o{ INCIDENT_STATUS_HISTORY : changes
  RESPONDERS |o--o{ INCIDENTS : "assigned to"
  RESPONDERS ||--o| RESPONDER_ROUTES : follows
  INCIDENTS |o--o{ RESPONDER_ROUTES : "trip to"
  ALERT_LEVELS ||--o{ ALERT_UPDATES : sets
  USERS ||--o{ ALERT_UPDATES : issues
  ALERT_LEVELS ||--o{ BROADCASTS : tags
  USERS ||--o{ BROADCASTS : writes
  CONTACT_CATEGORIES ||--o{ EMERGENCY_CONTACTS : groups

  BARANGAY { int barangay_id PK
             string name
             string municipality
             string province
             decimal center_latitude
             decimal center_longitude
             decimal min_latitude
             decimal max_latitude
             decimal min_longitude
             decimal max_longitude
             text boundary_geojson }
  ROLES { int role_id PK
          string role_name UK }
  PERMISSIONS { int permission_id PK
                string permission_key UK
                string label }
  ROLE_PERMISSIONS { int role_id PK,FK
                     int permission_id PK,FK }
  USERS { int user_id PK
          int role_id FK
          string full_name
          string email UK
          string password_hash
          datetime created_at }
  RESPONDERS { int responder_id PK
               int user_id FK
               string name
               string unit_type
               boolean is_available
               decimal home_latitude
               decimal home_longitude
               decimal last_latitude
               decimal last_longitude
               datetime last_location_at }
  RESPONDER_ROUTES { int responder_id PK,FK
                     int incident_id FK
                     string purpose
                     text path_json
                     int distance_m
                     int duration_s
                     decimal progress_m
                     datetime created_at }
  HAZARD_TYPES { int hazard_type_id PK
                 string name UK }
  INCIDENT_STATUSES { int status_id PK
                      string name UK
                      int sort_order }
  INCIDENTS { int incident_id PK
              string reference_no UK
              int reported_by FK
              int hazard_type_id FK
              text description
              string urgency
              decimal latitude
              decimal longitude
              string location_note
              string photo_path
              int current_status_id FK
              int assigned_responder_id FK
              datetime responder_confirmed_at
              datetime created_at
              datetime updated_at }
  INCIDENT_STATUS_HISTORY { int history_id PK
                            int incident_id FK
                            int status_id FK
                            int changed_by FK
                            datetime changed_at }
  HAZARD_ZONES { int zone_id PK
                 string name
                 int hazard_type_id FK
                 string severity
                 decimal center_latitude
                 decimal center_longitude
                 int radius_m
                 int created_by FK }
  EVACUATION_CENTERS { int center_id PK
                       string name
                       string address
                       decimal latitude
                       decimal longitude
                       int capacity
                       int occupancy
                       datetime updated_at }
  ALERT_LEVELS { int level_id PK
                 string code UK
                 string title
                 string action_text
                 string color_hex }
  ALERT_UPDATES { int alert_id PK
                  int level_id FK
                  string note
                  int issued_by FK
                  datetime issued_at }
  BROADCASTS { int broadcast_id PK
               int level_id FK
               string title
               text message
               int author_id FK
               datetime created_at }
  CONTACT_CATEGORIES { int category_id PK
                       string name UK
                       string icon
                       int sort_order }
  EMERGENCY_CONTACTS { int contact_id PK
                       int category_id FK
                       string name
                       string role_title
                       string phone
                       boolean is_hotline }
```