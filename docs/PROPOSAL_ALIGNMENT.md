# Proposal alignment (Barangay Disaster and Emergency Response System, called BDRS)

| Proposal detail | Where it is in the app |
|---|---|
| Residents report a hazard with GPS or by tapping the map | Report Hazard page (`IncidentForm` + `LocationPicker`), limited to Brgy. Cotcot |
| Interactive evacuation map with hazard zones, shelter capacity, walking routes | Evacuation Map page; walking routes follow real roads |
| Live incident status tracking, Reported to Resolved, with a moving responder marker | Live Tracking page; the movement is simulated along a real road route |
| Roles: Admin, Officer, Responder, Residents | Login, role-based menus, server-side permission checks |
| Alert levels and broadcasts | Alerts page |
| Emergency contacts directory | Emergency Contacts page (Admins fill in the real numbers) |
| Emerging technology: GIS-based hazard reporting with geolocation, interactive evacuation maps, live tracking | Leaflet and OpenStreetMap maps, Geolocation API, road routing |

Be accurate when presenting: responder movement is a simulation along real road routes, not live phone GPS. The map, geolocation, and road routes are real.