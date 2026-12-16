# QuickRide demo

## Google Maps setup

The booking flow uses Google Maps Places suggestions, address geocoding, and Maps Routes road distance. Enable the Maps JavaScript API, Places API, Geocoding API, and Routes API in a Google Cloud project, then create a browser key restricted to the app's website origins and those APIs.

- Local development: copy `.env.example` to `.env` and set `VITE_GOOGLE_MAPS_API_KEY`.
- Render: set `VITE_GOOGLE_MAPS_API_KEY` in the static site's environment settings before building the frontend.

The key is included in browser code by Vite, so restrict it by HTTP referrer and API. Without a configured key, rider booking cannot look up typed addresses or calculate a route fare; other app screens remain available.

## Ride categories and fares

Drivers register for one category: Bike, Car, Premium, Car XL, or Parcel Bike. New ride requests are shown only to drivers in that category. The server calculates the fare from the route distance sent by the Maps Routes API:

| Category | Rate |
| --- | ---: |
| Bike | ₹10/km |
| Car | ₹13/km |
| Premium | ₹14/km |
| Car XL | ₹15/km |
| Parcel Bike | ₹10.50/km |

Driver dashboards poll for matching ride requests while open. QuickRide Captains can enable browser notifications; those notifications require the dashboard to remain open.
