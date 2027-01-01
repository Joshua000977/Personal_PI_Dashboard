# Raspberry Pi Personal Dashboard

A modular, self-hosted dashboard built for a Raspberry Pi and a dedicated touchscreen. It brings system monitoring, weather, media controls, smart-home data, a Bambu Lab 3D printer, a filament inventory, and developer information into one local interface.

The project is both a practical everyday tool and a long-term portfolio project. New integrations can be added without redesigning the complete application.

> **Project status:** Active development. The main React/FastAPI foundation and several integrations are already working; the interface and deployment process are still being improved.

## Screenshots

### Connected applications

![Applications overview](docs/screenshots/applications.png)

### Filament shelf

![Filament shelf with a spool drawing, price, grams left and status for each filament](docs/screenshots/filaments.png)

<p>
  <img src="docs/screenshots/filament_scan.png" width="270" alt="Phone screen after a barcode scan, showing the filament that was found and a confirm button">
  <img src="docs/screenshots/filament_tag_app.png" width="270" alt="Android app Filament Tag after reading the tag of a Bambu Lab PLA Matte spool">
</p>

### Raspberry Pi monitoring

![System information and live monitoring](docs/screenshots/system.png)

### Weather dashboard

![Current weather and forecast](docs/screenshots/weather_app.png)

### Protected system controls

![Restart confirmation dialog](docs/screenshots/safety_confirmation.png)

## Features

### Implemented

- Raspberry Pi system information and service status
- Current weather information
- Home Assistant connection status
- Bambu Lab P1S monitoring through Home Assistant
  - Online state and current print status
  - Progress, remaining time, layers, and temperatures
  - Printer, hardware, AMS, filament, fan, and file information
  - Pause, resume, stop, and force-refresh controls
  - Chamber-light control
  - Printing-speed selection when the printer exposes the control
- Filament shelf for my 3D printing spools
  - Status for each spool: maybe, wanted, ordered, at home, or empty
  - Search, filters, prices, and a slider for the grams left
  - Barcode scan with the phone camera
  - NFC stickers that open a spool when you tap them
  - Spools of the same filament shown as one stack
  - Shopping list to copy
- Phone and laptop access over HTTPS through Tailscale
- Spotify integration
  - Current track, artist, album, artwork, and device information
  - Play, pause, previous, next, and shuffle controls
- GitHub repository overview
- Independent loading, online, offline, and error states for integrations
- Responsive dark interface built from reusable React pages and components
- Touchscreen-focused navigation and kiosk mode
- Configurable refresh intervals, temperature warning limit, and weather location
- Confirmation dialogs for critical Raspberry Pi controls

### Planned

- Further UI polish and a short demonstration video
- Bambu Lab camera and model preview
- Additional Spotify controls such as volume and repeat
- More Home Assistant entities and controls
- Finance and portfolio overview
- Configurable dashboard widgets and settings
- Docker Compose deployment for the complete dashboard
- Optional PostgreSQL persistence
- Optional MQTT support for future ESP32 and hardware projects
- WebSocket-based live updates where polling is no longer sufficient

## Technology

| Layer | Technology |
|---|---|
| Frontend | React, JavaScript, React Router, CSS |
| Backend | Python, FastAPI, httpx, psutil |
| Smart home | Home Assistant REST API |
| 3D printer | Bambu Lab integration in Home Assistant |
| Filament database | SQLite |
| Barcode scan | barcode-detector (ZXing), Open Filament Database |
| Phone and laptop access | Tailscale Serve |
| Media | Spotify Web API |
| Developer data | GitHub REST API |
| Host | Raspberry Pi 4 running Linux |
| Target display | 7-inch touchscreen |

PostgreSQL, MQTT, WebSockets, and a complete Docker Compose deployment are part of the future architecture, not requirements for the current version.

## Architecture

```mermaid
flowchart TD
    UI["React frontend"] --> API["FastAPI backend"]
    API --> PI["Raspberry Pi system"]
    API --> HA["Home Assistant"]
    API --> EXT["External APIs"]
    API --> DB["SQLite filament database"]
    HA --> BAMBU["Bambu Lab P1S"]
```

The frontend only communicates with the FastAPI backend. API credentials, Home Assistant tokens, entity IDs, OAuth tokens, and system-level operations remain on the backend.

See [docs/architecture.md](docs/architecture.md) for the complete technical design and data flows.

## Project Structure

The project currently follows this general structure:

```text
Personal_PI_Dashboard/
├── backend/
│   ├── routers/
│   │   ├── bambu.py
│   │   ├── filaments.py
│   │   ├── github.py
│   │   ├── home_assistant.py
│   │   ├── spotify.py
│   │   ├── system.py
│   │   └── weather.py
│   ├── scripts/
│   │   └── import_ofd.py
│   ├── services/
│   │   ├── bambu_service.py
│   │   ├── filament_service.py
│   │   ├── github_service.py
│   │   ├── home_assistant_service.py
│   │   ├── spotify_service.py
│   │   ├── system_service.py
│   │   └── weather_service.py
│   ├── main.py
│   ├── config.py
│   ├── database.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── utils/
│   │   └── App.jsx
│   ├── package.json
│   └── vite.config.js
├── docs/
│   ├── screenshots/
│   │   ├── applications.png
│   │   ├── filament_scan.png
│   │   ├── filament_tag_app.png
│   │   ├── filaments.png
│   │   ├── safety_confirmation.png
│   │   ├── system.png
│   │   └── weather_app.png
│   └── architecture.md
├── scripts/
│   ├── start-frontend.sh
│   └── start-kiosk.sh
├── .gitignore
├── LICENSE
└── README.md
```

The FastAPI backend is separated into thin API routers and service modules. Routers define the HTTP endpoints, while services contain integration and system logic. The React frontend follows the same modular approach with reusable components, hooks, contexts, and page-level views.

## Requirements

- Raspberry Pi or another Linux system
- Python 3.11 or newer
- Node.js and npm
- Home Assistant for smart-home and Bambu Lab integration
- A Home Assistant long-lived access token
- Spotify developer credentials for Spotify functionality
- Network access to the services used by the dashboard
- Tailscale for the camera and NFC functions on a phone (optional)

Individual integrations can be unavailable without preventing the rest of the dashboard from running.

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/Joshua000977/Personal_PI_Dashboard.git
cd Personal_PI_Dashboard
```

### 2. Set up the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Create the backend `.env` file from the provided example and add the credentials and entity IDs for the integrations you want to use.

Optional: import known filament barcodes from the Open Filament Database. This downloads about 6,500 barcodes of 1.75 mm spools. You can run it again later, and barcodes you already have stay unchanged.

```bash
python3 -m scripts.import_ofd
```

Start the backend:

```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0
```

Open the address printed by Vite in a browser. On another device in the local network, use the IP address of the Raspberry Pi instead of `localhost`. Vite sends all `/api` requests to the backend on port 8000.

### 4. Open it on a phone or laptop (optional)

Browsers only allow the camera and NFC on an HTTPS page. Tailscale Serve gives the Pi an HTTPS address that only devices in your own Tailscale network can open.

Install Tailscale on the Pi and on your phone or laptop, and sign in with the same account. Then build and start the frontend on the Pi:

```bash
cd frontend
npm run build
npm run preview -- --host 127.0.0.1 --port 5173 --strictPort
```

Open another terminal and share it in your Tailscale network:

```bash
tailscale serve --bg 5173
```

The command prints an address like `https://<your-pi>.<your-tailnet>.ts.net`. Use Serve and not Funnel, because Funnel makes the page public.

## Configuration

Sensitive configuration belongs in `backend/.env` and must never be committed.

The backend configuration includes categories such as:

- Frontend URL and CORS configuration
- Weather location
- Home Assistant URL and long-lived access token
- Bambu Lab Home Assistant entity IDs
- Spotify client ID, client secret, and redirect URI
- GitHub username

The frontend needs no backend address. `VITE_API_URL` stays empty, so the page uses its own address and Vite sends `/api` to the backend:

```env
VITE_API_URL=
```

Keep an `.env.example` file with empty or harmless example values so other users can understand the required configuration without exposing real secrets.

## Bambu Lab Integration

The dashboard does not connect directly to the printer. Home Assistant provides the printer entities, and FastAPI reads or controls those entities through the Home Assistant REST API.

Status flow:

```text
Bambu Lab P1S -> Home Assistant -> FastAPI -> React
```

Control flow:

```text
React button -> FastAPI allowlist -> Home Assistant service -> Bambu Lab P1S
```

The backend uses an allowlist for printer actions. The frontend cannot submit arbitrary Home Assistant domains, services, or entity IDs.

Some controls are only available in appropriate printer states. For example, pause and printing-speed controls may be unavailable while the printer is idle.

## Filament Shelf

I built this page to keep track of the filament for my 3D printer: what I have at home, how much is left, and what I still want to buy. Everything is saved in a SQLite database on the Pi.

There are four ways to add or find a spool:

| Way | What happens |
|---|---|
| Form | You type in the details yourself. |
| Barcode | The phone camera reads the code on the box. After you confirm, the spool is added to "at home". |
| NFC sticker | The page writes a link onto an empty sticker. Tapping the sticker later opens that spool. |
| Bambu Lab tag | A small Android app, Filament Tag, reads the tag inside the spool and opens the dashboard with the details. The app is not part of this repository. |

Scan flow:

```text
Phone camera -> barcode -> FastAPI -> SQLite -> filament found -> confirm
```

- If a filament that could match is wanted or ordered, the page asks "Did this arrive?" and moves it to "at home".
- If a barcode is unknown, the form opens. After you save it, the next scan of that code finds the filament.
- Shop labels with letters, for example from Amazon, also work.
- The price is filled in if the same filament is already on the shelf.
- Filaments with carbon or glass fibre are marked with "Hardened nozzle", because they wear out a normal nozzle.

The barcode scan works in any browser that can use the camera. Writing NFC stickers needs Chrome on Android.

The database is the file `backend/filaments.db`. It is created when the backend starts and is not uploaded to Git, so make your own backup.

Filament data from [Open Filament Database](https://openfilamentdatabase.org) (MIT).

## Error Handling

Each integration is handled independently. If Spotify, Home Assistant, GitHub, weather, or the printer is unavailable, the affected page displays an error or offline state while the rest of the dashboard remains usable.

The frontend distinguishes between:

- Initial loading
- Available and online
- Available but offline
- Authentication failure
- Integration or network error

## Security

- Secrets and access tokens stay in the backend.
- Real `.env` files are excluded from Git.
- Printer and system controls are exposed through explicit backend endpoints.
- Arbitrary Home Assistant service calls are not accepted from the frontend.
- The dashboard has no login, and it can restart or shut down the Pi. Use it only in a trusted network and never open it to the public internet.
- Access from outside goes through Tailscale, so only my own devices can open it.

## Roadmap

1. Continue polishing the Bambu Lab page and add camera or model previews.
2. Complete the remaining Spotify controls and presentation.
3. Improve visual consistency and responsive behavior across all pages.
4. Add a short demonstration video or GIF to the repository.
5. Add production frontend serving and automatic kiosk startup.
6. Add backend tests and automated GitHub checks.
7. Add Docker Compose deployment for the complete dashboard.
8. Add selected modules such as finance, MQTT devices, or persistent settings.

The roadmap is intentionally flexible. The dashboard is developed progressively, and every step should produce a useful improvement rather than only prepare for distant features.

## Motivation

This project is meant to become a real personal command center rather than a static demonstration. It combines frontend development, backend development, Linux, Raspberry Pi administration, networking, API integration, smart-home control, and hardware-related projects in one expandable system.

## License

This project is licensed under the [MIT License](LICENSE)
