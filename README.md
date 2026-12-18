# QuickRide — Ride Booking Demo

QuickRide is a full-stack ride-booking demonstration with separate rider and driver experiences. Riders can enter pickup and drop locations, compare vehicle fares, request rides, and follow ride progress. Drivers can register for one vehicle category, receive matching requests, accept a ride, share location, confirm pickup with an OTP, and complete the ride.

> **Project status:** Educational/demo application. Driver license numbers are checked for plausible format and placed in a manual pending-review flow; the app does not connect to an official license-verification provider. CASH, UPI, and CARD are ride payment selections only: the demo does not charge cards or process UPI transactions. Do not use this deployment for real transport operations or sensitive production data.

## Demo

- Live demo: [QuickRide on Render](https://ridesharelive-demo.onrender.com/)
- Frontend and backend deploy separately. The demo uses a Render PostgreSQL database.
- A Google Maps browser key is optional. When configured, the app can use Google Maps location features. Without it, location search and route calculations use the app's OpenStreetMap-based fallback.

## What the application does

### Rider

1. Create a rider account or sign in.
2. Set pickup using device location or search/type an address; set a destination.
3. Confirm the route to calculate road distance and fares.
4. Choose Bike, Car, Premium, Car XL, or Parcel Bike; optionally verify the configured coupon and select CASH, UPI, or CARD.
5. Request the ride and follow its status. Riders can optionally share their location during an active ride.
6. Show the start OTP to the driver at pickup and follow the trip to completion.

### Driver (QuickRide Captain)

1. Register a driver account, license number, and one vehicle category.
2. Driver access is held pending manual license review. Reviewers are configured on the API with `LICENSE_REVIEWER_EMAILS`.
3. Sign in after approval and receive open requests for the driver's vehicle category.
4. Accept a request, share live location, mark arrival, enter the rider's OTP to start, and finish the ride.

## Screens and capabilities

- Responsive landing page, signup, and login
- Rider booking form, route/fare quote, coupon verification, ride status/history
- Driver dashboard, category-matched requests, live location sharing, OTP-based ride start
- Reviewer-only license review dashboard
- Installable web app metadata and browser notification support while the driver dashboard remains open

## Technology and tools

| Area | Technology |
| --- | --- |
| Frontend | React 19, JavaScript (ES modules), Vite 7 |
| Styling | Tailwind CSS 3, PostCSS, responsive utility classes |
| Backend | Java 17, Spring Boot 3.5.3, Spring MVC REST API |
| Data access | Spring Data JPA / Hibernate |
| Authentication | Spring Security, JWT (JJWT 0.12.5) |
| Local database | H2 in-memory by default (data clears when the backend restarts) |
| Hosted database | PostgreSQL on Render |
| Mapping | Browser Geolocation API; Google Maps when configured; OpenStreetMap fallback |
| Build and deployment | npm, Maven Wrapper, Docker, Render Blueprint (`render.yaml`) |

## Architecture

![QuickRide colorful architecture and end-to-end workflow](quickride-workflow-architecture.svg)

The frontend makes JSON requests to the Spring Boot API. The API authenticates users, applies rider/driver/reviewer permissions, validates ride transitions and OTPs, calculates fare quotes and coupon discounts, and persists account and ride data through JPA. PostgreSQL is used by the hosted Render profile; local development defaults to H2.

## Ride workflow

![QuickRide booking, pickup, OTP, and ride completion workflow](quickride-start-to-finish.svg)

In short: **sign up/sign in → rider confirms locations and fare → matching driver accepts → driver and rider share location as enabled → driver marks arrival → rider provides OTP → ride starts → driver completes ride**.

### Roles and responsibilities

| Role | Main responsibilities |
| --- | --- |
| Rider | Set trip locations, compare fares, request/cancel or track own ride, share location optionally, provide start OTP |
| Driver | Register vehicle category and license details, receive matching requests, accept and update own ride, share location, verify OTP at pickup |
| License reviewer | Review pending driver applications and approve or reject them; reviewer emails are configured by the API operator |
| API | Enforce authorization and ride state transitions, issue/authenticate JWTs, calculate fare/coupon results, persist data |
| Operator/developer | Configure secrets, database, CORS, map key and reviewer access; deploy and monitor services |

## Repository structure

```text
.
├── README.md
├── render.yaml                       # Render frontend, API, and PostgreSQL blueprint
├── DEPLOY_DEMO.md                    # Demo deployment notes
├── quickride-workflow-architecture.svg
├── quickride-start-to-finish.svg
├── ridesharelive-frontend-main/
│   ├── src/
│   │   ├── App.jsx                   # App shell and navigation
│   │   ├── api.jsx                   # API request helper
│   │   ├── Login.jsx / Signup.jsx
│   │   ├── pages/                    # Rider, driver, license-review dashboards
│   │   └── components/               # Booking, maps, location sharing, ride UI
│   ├── public/                       # PWA metadata, service worker, favicon
│   ├── .env.example
│   └── package.json
└── ridesharelive-backend-main/
    ├── src/main/java/com/example/backend/
    │   ├── controller/               # Auth, rides, license review endpoints
    │   ├── service/                   # User and ride business rules
    │   ├── entity/                    # User and ride JPA models
    │   ├── repository/                # Spring Data repositories
    │   └── security/                  # JWT and Spring Security configuration
    ├── src/main/resources/            # Local and Render database profiles
    ├── Dockerfile
    └── pom.xml
```

## Run locally

### Requirements

- Node.js and npm
- Java 17
- No separate database is needed for a basic local run: H2 is the default. H2 is in-memory, so its data is reset when the backend stops.

Open two terminals from the repository root.

**Terminal 1 — backend (Windows PowerShell):**

```powershell
cd .\ridesharelive-backend-main
./mvnw.cmd spring-boot:run
```

The API listens on `http://localhost:8080` by default.

**Terminal 2 — frontend (Windows PowerShell):**

```powershell
cd .\ridesharelive-frontend-main
npm install
Copy-Item .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Keep both terminal windows running while using the app. For macOS/Linux, use `./mvnw spring-boot:run` in the backend directory and the same npm commands in the frontend directory.

### Optional Google Maps configuration

Set `VITE_GOOGLE_MAPS_API_KEY` in `ridesharelive-frontend-main/.env` if using Google Maps services. Enable only the Google APIs needed by the project and restrict the browser key by website referrer and API. Do not commit `.env` files or unrestricted keys. Without the key, the frontend has an OpenStreetMap-based location and routing fallback.

### Optional local application settings

Backend settings are read from environment variables (see `ridesharelive-backend-main/src/main/resources/application.properties`). For hosted PostgreSQL, use the Render profile and provide database connection values. Use strong, unique values for `JWT_SECRET`, `RIDE_OTP_SECRET`, and `LICENSE_ENCRYPTION_SECRET`; configure `LICENSE_REVIEWER_EMAILS` as a comma-separated list of reviewer sign-in emails. Keep these secrets in the deployment environment, never in source control.

## API overview

The backend exposes REST endpoints under `/auth`, `/rides`, and `/admin/drivers`. Main operations include:

| Area | Operations |
| --- | --- |
| Authentication | `POST /auth/signup`, `POST /auth/login`, `POST /auth/driver-application` |
| Ride booking | `POST /rides/quotes`, `POST /rides/coupon/verify`, `POST /rides/book` |
| Ride progress | `GET /rides/requested`, `GET /rides/status/{rideId}`, `POST /rides/status/{rideId}`, arrival confirmation and location endpoints under `/rides/{rideId}` |
| Rider/driver records | `GET /rides/history` |
| License review | `GET /admin/drivers/pending`, `POST /admin/drivers/{driverId}/license-status` |

Authenticated operations use a JWT bearer token. See the controller classes for request fields and response details. The endpoints are intended for the included frontend and demo, not as a production public API contract.

## Deployment (Render demo)

The root `render.yaml` defines three resources: a Docker-based Spring Boot API, a static Vite frontend, and a managed PostgreSQL database. To deploy your own copy:

1. Push this repository to GitHub. Keep credentials and local `.env` files out of Git.
2. In Render, create a Blueprint from the repository and review the resources and environment variables in `render.yaml`.
3. Set the frontend's `VITE_GOOGLE_MAPS_API_KEY` if using Google Maps. Set coupon values and the backend reviewer email list if needed.
4. Deploy the API, frontend, and database; confirm the frontend API URL and backend CORS origin match your actual Render URLs.
5. Use separate rider and driver accounts in separate browser profiles to demonstrate a ride flow.

The included Render free/demo configuration may sleep or have storage/service limitations. It is for learning and review, not a production deployment. See [DEPLOY_DEMO.md](DEPLOY_DEMO.md) for the existing deployment notes.

## Security and demo limitations

- License number format checking is not official license validation. Driver onboarding uses the configured human review flow.
- Payment methods are stored as a choice for the demo; no payment gateway or actual payment settlement is integrated.
- Driver request notifications depend on the dashboard polling while open; browser notifications require permission and an open dashboard.
- Map search, route availability, distance, and fares depend on the configured map provider or fallback service. Verify route/fare accuracy before any real-world use.
- Configure strong secrets, HTTPS, CORS, database backups, logging/monitoring, rate limiting, and privacy/retention rules before any production use.

## Useful development commands

```bash
# Frontend (from ridesharelive-frontend-main)
npm run dev
npm run lint
npm run build

# Backend (from ridesharelive-backend-main)
./mvnw spring-boot:run
./mvnw test
```

## License

No license file is currently included. Add a `LICENSE` file before granting others permission to reuse or distribute this project.
