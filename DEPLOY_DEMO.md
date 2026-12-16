# Publish a RideShareLive demo

This repository is configured for a temporary Render demo using a static frontend, a Java API, and PostgreSQL. It is not production infrastructure.

## Deploy

1. Put the contents of `D:\Aimerz2` in a GitHub repository. Keep the repository private if you do not want the source code public. Do not add `.env.local`, API keys, or other secrets.
2. Sign in to Render and create a new Blueprint from that repository. Render reads the root `render.yaml` and creates the frontend, API, and database.
3. Wait for all three resources to finish deploying. The frontend URL will be `https://ridesharelive-demo.onrender.com` if that service name is available. If Render assigns a different service name, update `VITE_API_BASE_URL` on the frontend and `CORS_ALLOWED_ORIGINS` on the API to match the actual URLs, then redeploy.
4. Open the frontend URL and create rider and driver accounts with the sign-up form. Use the two accounts in separate browser profiles to test requesting, accepting, tracking, and completing a ride.
5. To show the Google map, set `VITE_GOOGLE_MAPS_API_KEY` on the static site and rebuild. Restrict that browser key to the deployed site origin in Google Cloud.

The Render free tier can sleep or reset data under its current limits. Use this setup for a review/demo only, not real riders or drivers.
