# Proposal alignment (Barangay Disaster and Emergency Response System, called BDRS)

| Proposal detail | Where it is in the app |
|---|---|
| Residents report a hazard with GPS or by tapping the map | Report Hazard page (`IncidentForm` + `LocationPicker`), limited to Brgy. Sabang |
| Interactive evacuation map with hazard zones, shelter capacity, walking routes | Evacuation Map page; walking routes follow real roads |
| Live incident status tracking, Reported to Resolved, with a moving responder marker | Live Tracking page; the marker follows the responder's live GPS, or a simulation along a real road route when GPS is not shared |
| Roles: Admin, Officer, Responder, Residents | Login, role-based menus, server-side permission checks |
| Alert levels and broadcasts | Alerts page |
| Emerging technology: GIS-based hazard reporting with geolocation, interactive evacuation maps, live tracking | Leaflet and OpenStreetMap maps, Geolocation API, road routing |

Be accurate when presenting: the marker is live GPS only when the responder turns on Share live location. Otherwise it is a simulation along the real road route. The page labels which one it is.