# Site Audit (prototype)

Mobile web app for a drone-obstacle route audit: one drive, one report. All sites, routes and obstacles are invented: five mock locations around Houston, each with a West and an East loop.


https://github.com/user-attachments/assets/31eee9f3-a601-4305-92d6-f8dcb1ead660


To use other sites, put a list of `{ lat, lng, west, east }` (the last two are Google Maps links) in `private/sites.json`. They show up as Mock Location 1, 2, 3 and so on. Git ignores that folder, but **a build made with the file contains its links**, so remove it before building for public hosting.

Working: nearest-site and route choice, the audit map, adding and editing obstacles, the summary and the report. Not built yet: height measurement, offline/PWA.

**Live demo: https://wojciechwnek.github.io/site_audit_demo/** (best on a phone; allow location when asked)

Built with React, TypeScript, Vite, Leaflet and IndexedDB, without a backend.

## Run

Needs Node.js 22 or newer.

```bash
npm install
npm run dev        # on this computer: http://localhost:5280
npm test
npm run build      # type check + production build
```

## Test on a phone

iOS only allows GPS over HTTPS, so there is a separate command:

```bash
npm run dev:phone
```

1. Put the phone and computer on the same network. The phone's own hotspot works.
2. Open the `https://…:5280` "Network" address in Safari (Chrome on Android).
3. The certificate is self-signed, so the browser warns. In Safari: Show Details → visit this website.
4. Allow location when asked. If macOS asks about incoming connections for Node, allow them.

The computer has to stay on with the command running. To use the app without it, host the build on an HTTPS address.

## How it works

- **Site and route:** the nearest site by GPS, which can be changed. The route comes from the schedule: Monday, Wednesday and Friday, West and East taking turns (`src/domain/schedule.ts`). The Schedule tab shows it as a calendar. On other days the app offers the next scheduled route.
- **Map:** follows the phone until you drag it. "Me" follows again, "All" shows every obstacle.
- **Pin:** starts at the phone's position. Drag the map until the pin is on the obstacle, or enter coordinates. There is no compass: Safari reports where the phone's top edge points, which is unreliable when it is held upright or near a car.
- **Duplicates:** an obstacle within 100 m of the pin prompts "Same obstacle?" (`src/config.ts`).
- **Drafts:** a half-entered obstacle is saved as you go, so it survives a page reload.
- **Photos:** saved as JPEGs of at most 2560 px, without the original file's metadata.
- **Report:** date and time come from the earliest photo, else from now. Name and brief description are left for you to fill in. "Did you observe any obstacles?" is "Yes" only when new ones were added; confirmed and gone ones go under "Other observations". Changed text goes back to automatic when the obstacles behind it change, so a report can't miss a later addition.
- **Submit report** ends the audit and adds the report to History. In this prototype that is on the device only: **nothing is sent anywhere, although the app says "Report submitted".**

## Data and privacy

- Audits stay in this browser's IndexedDB. There is no backend and no analytics.
- Map backgrounds come from OpenStreetMap, which therefore sees the phone's IP address and which area is viewed. It is the only external service the app loads. Fine for a prototype; check its tile usage policy before wider use.
- "Google Maps" opens the route in Google Maps.
- Safari may delete site data after 7 days of browser use without opening the site. Apps added to the Home Screen are not subject to that limit.
- Data is tied to the address: a changed IP or port starts with an empty app.

## Structure

- `src/domain`: pure logic with tests (route choice, distance, duplicates, coordinates, photo dates, report text)
- `src/data`: IndexedDB and mock data. `KnownObstacleSource` and `ReportTarget` are the interfaces to replace with a shared sheet, form or work-order API
- `src/ui`: screens. The font is Hanken Grotesk, under the SIL Open Font License and is served by the app itself
