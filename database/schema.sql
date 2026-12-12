-- =====================================================================
-- BDRS database (MySQL 8) for Brgy. Cotcot, Liloan, Cebu
-- Creates the database, the tables, and the starting data.
--
-- Run it once:   mysql -u root -p < database/schema.sql
-- (or open it in MySQL Workbench and run it)
-- WARNING: it drops and recreates the tables, so existing data is erased.
-- Demo account passwords (all four): demo123
-- All dates are stored in UTC (the server reads them as UTC).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS bdrs
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bdrs;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS responder_routes, role_permissions, permissions, emergency_contacts, contact_categories,
  broadcasts, alert_updates, alert_levels, evacuation_centers, hazard_zones, incident_status_history,
  incidents, incident_statuses, hazard_types, responders, users, roles, barangay;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- TABLES
-- ---------------------------------------------------------------------

-- The one barangay this system serves. The map and all reports stay inside its limits.
CREATE TABLE barangay (
  barangay_id       INT PRIMARY KEY AUTO_INCREMENT,
  name              VARCHAR(60) NOT NULL,
  municipality      VARCHAR(60) NOT NULL,
  province          VARCHAR(60) NOT NULL,
  center_latitude   DECIMAL(9,6) NOT NULL,
  center_longitude  DECIMAL(9,6) NOT NULL,
  min_latitude      DECIMAL(9,6) NOT NULL,
  max_latitude      DECIMAL(9,6) NOT NULL,
  min_longitude     DECIMAL(9,6) NOT NULL,
  max_longitude     DECIMAL(9,6) NOT NULL,
  boundary_geojson  LONGTEXT NULL
);

CREATE TABLE roles (
  role_id    INT PRIMARY KEY AUTO_INCREMENT,
  role_name  VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE permissions (
  permission_id   INT PRIMARY KEY AUTO_INCREMENT,
  permission_key  VARCHAR(40) NOT NULL UNIQUE,
  label           VARCHAR(80) NOT NULL
);

CREATE TABLE role_permissions (
  role_id        INT NOT NULL,
  permission_id  INT NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE CASCADE,
  FOREIGN KEY (permission_id) REFERENCES permissions(permission_id) ON DELETE CASCADE
);

-- Passwords are stored hashed (scrypt), never as plain text.
CREATE TABLE users (
  user_id        INT PRIMARY KEY AUTO_INCREMENT,
  role_id        INT NOT NULL,
  full_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(120) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  created_at     DATETIME NOT NULL,
  FOREIGN KEY (role_id) REFERENCES roles(role_id)
);

CREATE TABLE responders (
  responder_id      INT PRIMARY KEY AUTO_INCREMENT,
  user_id           INT NULL UNIQUE,
  name              VARCHAR(80) NOT NULL,
  unit_type         ENUM('Rescue','Medical','Fire','Patrol') NOT NULL,
  is_available      TINYINT(1) NOT NULL DEFAULT 1,
  home_latitude     DECIMAL(9,6) NOT NULL,
  home_longitude    DECIMAL(9,6) NOT NULL,
  last_latitude     DECIMAL(9,6) NOT NULL,
  last_longitude    DECIMAL(9,6) NOT NULL,
  last_location_at  DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

CREATE TABLE hazard_types (
  hazard_type_id  INT PRIMARY KEY AUTO_INCREMENT,
  name            VARCHAR(30) NOT NULL UNIQUE
);

CREATE TABLE incident_statuses (
  status_id   INT PRIMARY KEY AUTO_INCREMENT,
  name        VARCHAR(20) NOT NULL UNIQUE,
  sort_order  INT NOT NULL
);

-- MAIN TABLE: hazard reports (full CRUD in the API)
CREATE TABLE incidents (
  incident_id            INT PRIMARY KEY AUTO_INCREMENT,
  reference_no           VARCHAR(15) NULL UNIQUE,
  reported_by            INT NOT NULL,
  hazard_type_id         INT NOT NULL,
  description            TEXT NOT NULL,
  urgency                ENUM('Low','Medium','High','Critical') NOT NULL DEFAULT 'Medium',
  latitude               DECIMAL(9,6) NOT NULL,
  longitude              DECIMAL(9,6) NOT NULL,
  location_note          VARCHAR(150) NULL,
  photo_path             VARCHAR(255) NULL,
  current_status_id      INT NOT NULL,
  assigned_responder_id  INT NULL,
  responder_confirmed_at DATETIME NULL,   -- set when the assigned responder accepts the assignment
  created_at             DATETIME NOT NULL,
  updated_at             DATETIME NOT NULL,
  FOREIGN KEY (reported_by) REFERENCES users(user_id),
  FOREIGN KEY (hazard_type_id) REFERENCES hazard_types(hazard_type_id),
  FOREIGN KEY (current_status_id) REFERENCES incident_statuses(status_id),
  FOREIGN KEY (assigned_responder_id) REFERENCES responders(responder_id) ON DELETE SET NULL,
  INDEX idx_incidents_reporter (reported_by),
  INDEX idx_incidents_responder (assigned_responder_id),
  INDEX idx_incidents_status (current_status_id)
);

-- Every status change with its time (feeds the progress timeline)
CREATE TABLE incident_status_history (
  history_id   INT PRIMARY KEY AUTO_INCREMENT,
  incident_id  INT NOT NULL,
  status_id    INT NOT NULL,
  changed_by   INT NULL,
  changed_at   DATETIME NOT NULL,
  FOREIGN KEY (incident_id) REFERENCES incidents(incident_id) ON DELETE CASCADE,
  FOREIGN KEY (status_id) REFERENCES incident_statuses(status_id),
  FOREIGN KEY (changed_by) REFERENCES users(user_id) ON DELETE SET NULL,
  INDEX idx_history_incident (incident_id)
);

-- The road route a responder is following right now (one per responder).
-- path_json is a list of [lat, lng] points taken from a real road-routing service.
CREATE TABLE responder_routes (
  responder_id  INT PRIMARY KEY,
  incident_id   INT NULL,
  purpose       ENUM('RESPOND','RETURN') NOT NULL,
  path_json     LONGTEXT NOT NULL,
  distance_m    INT NOT NULL,
  duration_s    INT NOT NULL,
  progress_m    DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at    DATETIME NOT NULL,
  FOREIGN KEY (responder_id) REFERENCES responders(responder_id) ON DELETE CASCADE,
  FOREIGN KEY (incident_id) REFERENCES incidents(incident_id) ON DELETE CASCADE
);

CREATE TABLE hazard_zones (
  zone_id           INT PRIMARY KEY AUTO_INCREMENT,
  name              VARCHAR(80) NOT NULL,
  hazard_type_id    INT NOT NULL,
  severity          ENUM('Low','Medium','High') NOT NULL,
  center_latitude   DECIMAL(9,6) NOT NULL,
  center_longitude  DECIMAL(9,6) NOT NULL,
  radius_m          INT NOT NULL,
  created_by        INT NULL,
  FOREIGN KEY (hazard_type_id) REFERENCES hazard_types(hazard_type_id),
  FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL
);

-- Status (Available / Nearly Full / Full) is calculated from occupancy and capacity.
CREATE TABLE evacuation_centers (
  center_id   INT PRIMARY KEY AUTO_INCREMENT,
  name        VARCHAR(100) NOT NULL,
  address     VARCHAR(150) NOT NULL,
  latitude    DECIMAL(9,6) NOT NULL,
  longitude   DECIMAL(9,6) NOT NULL,
  capacity    INT NOT NULL,
  occupancy   INT NOT NULL DEFAULT 0,
  updated_at  DATETIME NOT NULL,
  CONSTRAINT chk_capacity CHECK (capacity >= 1),
  CONSTRAINT chk_occupancy CHECK (occupancy >= 0 AND occupancy <= capacity)
);

CREATE TABLE alert_levels (
  level_id     INT PRIMARY KEY AUTO_INCREMENT,
  code         VARCHAR(10) NOT NULL UNIQUE,
  title        VARCHAR(60) NOT NULL,
  action_text  VARCHAR(200) NOT NULL,
  color_hex    CHAR(7) NOT NULL
);

-- The newest row is the current alert level.
CREATE TABLE alert_updates (
  alert_id   INT PRIMARY KEY AUTO_INCREMENT,
  level_id   INT NOT NULL,
  note       VARCHAR(255) NULL,
  issued_by  INT NOT NULL,
  issued_at  DATETIME NOT NULL,
  FOREIGN KEY (level_id) REFERENCES alert_levels(level_id),
  FOREIGN KEY (issued_by) REFERENCES users(user_id)
);

CREATE TABLE broadcasts (
  broadcast_id  INT PRIMARY KEY AUTO_INCREMENT,
  level_id      INT NOT NULL,
  title         VARCHAR(120) NOT NULL,
  message       TEXT NOT NULL,
  author_id     INT NOT NULL,
  created_at    DATETIME NOT NULL,
  FOREIGN KEY (level_id) REFERENCES alert_levels(level_id),
  FOREIGN KEY (author_id) REFERENCES users(user_id)
);

CREATE TABLE contact_categories (
  category_id  INT PRIMARY KEY AUTO_INCREMENT,
  name         VARCHAR(40) NOT NULL UNIQUE,
  icon         VARCHAR(30) NOT NULL,
  sort_order   INT NOT NULL
);

CREATE TABLE emergency_contacts (
  contact_id   INT PRIMARY KEY AUTO_INCREMENT,
  category_id  INT NOT NULL,
  name         VARCHAR(100) NOT NULL,
  role_title   VARCHAR(100) NOT NULL,
  phone        VARCHAR(30) NOT NULL,
  is_hotline   TINYINT(1) NOT NULL DEFAULT 0,
  FOREIGN KEY (category_id) REFERENCES contact_categories(category_id)
);

-- ---------------------------------------------------------------------
-- STARTING DATA
-- ---------------------------------------------------------------------

-- Brgy. Cotcot, Municipality of Liloan, Cebu. The center is the approximate point from PhilAtlas.
-- The limits are a rectangle used until the exact boundary is downloaded from OpenStreetMap.
INSERT INTO barangay (name, municipality, province, center_latitude, center_longitude,
                      min_latitude, max_latitude, min_longitude, max_longitude)
VALUES ('Cotcot', 'Liloan', 'Cebu', 10.428500, 124.002000, 10.408500, 10.448500, 123.980000, 124.024000);

INSERT INTO roles (role_name) VALUES ('ADMIN'), ('OFFICER'), ('RESPONDER'), ('RESIDENT');

INSERT INTO permissions (permission_key, label) VALUES
  ('viewAlerts', 'View disaster alerts'),
  ('useMap', 'Use the evacuation map'),
  ('viewContacts', 'View emergency contacts'),
  ('submitReport', 'Submit hazard reports'),
  ('trackOwnIncidents', 'Track own submitted incidents'),
  ('editOwnReport', 'Edit own report (before it is verified)'),
  ('deleteOwnReport', 'Delete own report (before it is verified)'),
  ('viewAllIncidents', 'Review all submitted reports'),
  ('viewAssignedIncidents', 'View assigned incidents'),
  ('viewResponders', 'See responder locations'),
  ('verifyIncident', 'Verify incidents'),
  ('assignResponder', 'Assign responders'),
  ('editAnyIncident', 'Edit any unresolved report'),
  ('deleteAnyIncident', 'Delete any report'),
  ('updateResponseStatus', 'Accept, start, arrive at, and resolve own assignments'),
  ('updateAvailability', 'Update responder availability'),
  ('viewInstructions', 'View emergency instructions'),
  ('updateAlerts', 'Update disaster alert level'),
  ('publishBroadcast', 'Create and publish broadcasts'),
  ('manageBroadcasts', 'Delete broadcasts'),
  ('monitorShelters', 'Monitor evacuation centers'),
  ('manageShelters', 'Manage evacuation centers'),
  ('manageHazardZones', 'Manage hazard zones'),
  ('manageContacts', 'Manage emergency contacts'),
  ('manageUsers', 'Manage user accounts'),
  ('viewStats', 'View system statistics');

-- Admin has every permission
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id FROM roles r CROSS JOIN permissions p WHERE r.role_name = 'ADMIN';

-- Other roles
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM roles r JOIN permissions p
  ON (r.role_name, p.permission_key) IN (
    ('OFFICER', 'viewAlerts'),
    ('RESPONDER', 'viewAlerts'),
    ('RESIDENT', 'viewAlerts'),
    ('OFFICER', 'useMap'),
    ('RESPONDER', 'useMap'),
    ('RESIDENT', 'useMap'),
    ('OFFICER', 'viewContacts'),
    ('RESPONDER', 'viewContacts'),
    ('RESIDENT', 'viewContacts'),
    ('RESIDENT', 'submitReport'),
    ('RESIDENT', 'trackOwnIncidents'),
    ('RESIDENT', 'editOwnReport'),
    ('RESIDENT', 'deleteOwnReport'),
    ('OFFICER', 'viewAllIncidents'),
    ('RESPONDER', 'viewAssignedIncidents'),
    ('OFFICER', 'viewResponders'),
    ('RESPONDER', 'viewResponders'),
    ('OFFICER', 'verifyIncident'),
    ('OFFICER', 'assignResponder'),
    ('OFFICER', 'editAnyIncident'),
    ('RESPONDER', 'updateResponseStatus'),
    ('RESPONDER', 'updateAvailability'),
    ('OFFICER', 'viewInstructions'),
    ('RESPONDER', 'viewInstructions'),
    ('OFFICER', 'updateAlerts'),
    ('OFFICER', 'publishBroadcast'),
    ('OFFICER', 'monitorShelters'),
    ('OFFICER', 'manageHazardZones'),
    ('OFFICER', 'viewStats')
  );

INSERT INTO hazard_types (name) VALUES ('Flood'), ('Fire'), ('Landslide'), ('Earthquake'), ('Road Accident'), ('Other');

INSERT INTO incident_statuses (name, sort_order) VALUES
  ('Reported', 1), ('Verified', 2), ('Assigned', 3), ('En Route', 4), ('On Scene', 5), ('Resolved', 6);

INSERT INTO alert_levels (code, title, action_text, color_hex) VALUES
  ('GREEN',  'Normal conditions',            'No action needed. Stay informed.', '#1f9d55'),
  ('YELLOW', 'Advisory: be prepared',        'Prepare your go-bag and review your evacuation route.', '#e0a800'),
  ('ORANGE', 'Warning: prepare to evacuate', 'Be ready to leave. Move vulnerable family members first.', '#e8710a'),
  ('RED',    'Emergency: evacuate now',      'Leave immediately for the nearest evacuation center.', '#d62839');

-- Demo accounts (password for all: demo123)
INSERT INTO users (role_id, full_name, email, password_hash, created_at) VALUES
  (1, 'Barangay Admin',    'admin@cotcot.demo',     'scrypt$205c6863eef7b22edcaede6b87002822$9124af9cd4b07a780f2bc776148f36bb1999d7c3af28ef814b25693944b09334b0110168cbbdd63a86f35e4eb6b625d8821960f2840ced3466064ddcaac7c404', UTC_TIMESTAMP()),
  (2, 'Barangay Officer',  'officer@cotcot.demo',   'scrypt$e989ef9bd22dca6fa193147f066eaef9$75ba0100ba93b378c6b1feaeaacd9be18b6d5f295217102cf54166c3bbf685b31d721cfd9837a3ef58c95531f46a8a43e1225e1d61b2e9a5805cd364d047c6a7', UTC_TIMESTAMP()),
  (3, 'Barangay Responder','responder@cotcot.demo', 'scrypt$86038f7ee29af4fa81ce2579db5ffe25$328d09a2d38b7217561d0c1206367420276f5dba34e0ba49b53080e063c5a7d9d58c238dafd70e62a4ddd8dec3e98cc30580f41b12ab68cecc5ae56b2aa4b918', UTC_TIMESTAMP()),
  (4, 'Barangay Resident', 'resident@cotcot.demo',  'scrypt$a90d6df3162a3f3ec64cf0f38aacf1d7$c8e35a9cb5fd509359cc84c80ac273749121522256d5c82be3c0c8fe7d3151d4f3a4773941416160b5768f64b708132594770af5f2e95e9c9a2d6b3027f9bdfd', UTC_TIMESTAMP());

-- Responder teams. Home points are near the barangay center; the router snaps them to the nearest road.
-- Move them to the real barangay hall / station in the app (Responders are linked to accounts on the Users page).
INSERT INTO responders (user_id, name, unit_type, is_available, home_latitude, home_longitude,
                        last_latitude, last_longitude, last_location_at) VALUES
  (3,    'Cotcot BDRRM Team A',    'Rescue',  1, 10.428700, 124.001800, 10.428700, 124.001800, UTC_TIMESTAMP()),
  (NULL, 'Cotcot BDRRM Team B',    'Rescue',  1, 10.428300, 124.002400, 10.428300, 124.002400, UTC_TIMESTAMP()),
  (NULL, 'Barangay Tanod Patrol 1','Patrol',  1, 10.429000, 124.001500, 10.429000, 124.001500, UTC_TIMESTAMP()),
  (NULL, 'BHERT Medical Team',     'Medical', 1, 10.428000, 124.002000, 10.428000, 124.002000, UTC_TIMESTAMP());

-- Evacuation sites used by Cotcot residents (names from news and DSWD reports).
-- The map positions are APPROXIMATE: confirm each one in the app (Evacuation Centers > Edit > tap the map).
-- Capacity of Tiltilon Elementary School is based on the 509 evacuees it housed during Typhoon Tino;
-- the other two capacities are placeholders to be replaced with the real figures.
INSERT INTO evacuation_centers (name, address, latitude, longitude, capacity, occupancy, updated_at) VALUES
  ('Tiltilon Elementary School', 'Sitio Tiltilon, Brgy. Cotcot, Liloan', 10.431000, 124.004500, 500, 0, UTC_TIMESTAMP()),
  ('Cotcot Gym',                 'Brgy. Cotcot, Liloan',                  10.427500, 124.003000, 200, 0, UTC_TIMESTAMP()),
  ('Purok Mansanitas Gym',       'Purok Mansanitas, Brgy. Cotcot, Liloan',10.429500, 123.999500, 150, 0, UTC_TIMESTAMP());

-- The alert level starts at GREEN
INSERT INTO alert_updates (level_id, note, issued_by, issued_at)
VALUES (1, 'Normal conditions in Brgy. Cotcot.', 2, UTC_TIMESTAMP());

-- Emergency contacts. Only numbers confirmed from public sources are filled in.
-- The others say "Not yet added": an Admin enters the real numbers on the Contacts page.
INSERT INTO contact_categories (name, icon, sort_order) VALUES
  ('Emergency Hotlines', 'Phone', 1),
  ('Barangay and Municipal Offices', 'Users', 2),
  ('Police', 'ShieldAlert', 3),
  ('Fire Protection', 'Flame', 4),
  ('Health and Ambulance', 'HeartPulse', 5);

INSERT INTO emergency_contacts (category_id, name, role_title, phone, is_hotline) VALUES
  (1, 'National Emergency Hotline', 'Police, fire, and medical emergencies', '911', 1),
  (1, 'Cebu Provincial DRRMO', 'Provincial disaster office (verify before use)', '888-2300', 0),
  (2, 'Brgy. Cotcot Barangay Hall', 'Barangay Captain and Councilors', 'Not yet added', 0),
  (2, 'Liloan MDRRMO', 'Municipal disaster risk reduction office', 'Not yet added', 0),
  (3, 'Liloan Municipal Police Station', 'Peace and order, crime reports', 'Not yet added', 0),
  (4, 'Liloan Fire Station (BFP)', 'Fires and rescue', 'Not yet added', 0),
  (5, 'Liloan Rural Health Unit', 'Medical help and first aid', 'Not yet added', 0),
  (5, 'Ambulance Service', 'Patient transport', 'Not yet added', 0);