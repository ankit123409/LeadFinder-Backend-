# Business Lead Generator API

A Node.js API that searches businesses with Google Places API (New), checks listed websites, extracts publicly displayed business email addresses, and optionally sends a personalized email using Brevo.

## Requirements

- Node.js 20+
- Google Places API (New) enabled in Google Cloud, with billing configured
- Brevo account and verified sender email/domain

## Setup

```bash
npm install
cp .env.example .env
```

Add your credentials to `.env`:

```env
PORT=8001
CORS_ORIGIN=http://localhost:5173
GOOGLE_PLACES_API_KEY=your_key
BREVO_SMTP_HOST=smtp-relay.brevo.com
BREVO_SMTP_PORT=587
BREVO_SMTP_USER=your_brevo_smtp_login
BREVO_SMTP_PASSWORD=your_brevo_smtp_key
MAIL_FROM=you@yourdomain.com
MAIL_FROM_NAME=Ankit
MAIL_CC=anksappdevelopment1999@gmail.com
MAX_EMAILS_PER_REQUEST=10
EMAIL_DELAY_MS=3000
WEBSITE_TIMEOUT_MS=10000
```

Never commit `.env` or expose API keys in frontend code.
Localhost and 127.0.0.1 frontend origins are allowed automatically in all environments so a local frontend can call the deployed API. For a deployed frontend, set `CORS_ORIGIN` to its exact origin (or a comma-separated list of origins).

## Run

```bash
npm run dev
```

Health check: `GET http://localhost:8001/health`

## Deploy to Vercel

Import this repository into Vercel with the repository root (`.`) as the project root. The included `vercel.json` routes all requests through the Express function in `api/index.js`. In Project Settings, make sure Root Directory is the repository root and remove any custom Build Command or Output Directory override. Deploy the latest commit on the connected production branch. The root URL displays a welcome page, and `/health` is a health check. The configuration indicators confirm only that settings are present, not that provider credentials work.

Add the required environment variables in **Project Settings → Environment Variables** before deploying:

- `GOOGLE_PLACES_API_KEY` for business searches
- `BREVO_SMTP_HOST`, `BREVO_SMTP_PORT`, `BREVO_SMTP_USER`, `BREVO_SMTP_PASSWORD`, and `MAIL_FROM` to send email
- `CORS_ORIGIN` set to the exact origin of the frontend that calls this API

Add any optional settings from `.env.example` that you need. Redeploy after changing environment variables. Do not upload `.env` or put secrets in frontend code.

After deployment, verify `https://<your-domain>/` and `https://<your-domain>/health` both return HTTP 200 before testing the POST API endpoints. A Vercel `NOT_FOUND` response means the project is not serving this deployment (check the connected repository, production branch, Root Directory, and latest deployment status); it is not an API-key or CORS error.

## Main API

`POST http://localhost:8001/api/find-businesses`

Preview mode (recommended first):

```bash
curl -X POST http://localhost:8001/api/find-businesses \
  -H "Content-Type: application/json" \
  -d '{"city":"Vapi","category":"phone repair shop","maxResults":20,"sendEmails":false}'
```

Sending mode:

```bash
curl -X POST http://localhost:8001/api/find-businesses \
  -H "Content-Type: application/json" \
  -d '{"city":"Vapi","category":"phone repair shop","maxResults":20,"sendEmails":true}'
```

Sending mode sends only to business email addresses publicly displayed on the business website and limits sends using `MAX_EMAILS_PER_REQUEST`. Review each result and draft in preview mode before enabling sending.

## Send an email from a lead

The UI's **Send email** button can send the selected lead's found address and the reviewed draft through:

`POST http://localhost:8001/api/send-email`

```json
{
  "to": "business@example.com",
  "subject": "A website improvement idea",
  "textContent": "Hi there,\n\nI would be happy to share a few suggestions."
}
```

`htmlContent` is optional. When omitted, the API creates an HTML version from `textContent`. The sender address is `MAIL_FROM`; configure it to an address verified in Brevo. Every sent email is also CC'd to `MAIL_CC` (defaults to `anksappdevelopment1999@gmail.com`) for tracking. Keep `BREVO_SMTP_PASSWORD` on the server and never send it from the UI.

## Google Places setup

1. Create/select a project in Google Cloud Console.
2. Enable Places API (New).
3. Configure billing and API key restrictions.
4. Put the key in `GOOGLE_PLACES_API_KEY`.
5. The API uses Text Search and a field mask to limit returned data.

Google Places API usage is billable and subject to Google's terms, quotas and storage/display requirements. Check current Google Maps Platform terms before using or retaining results.

If a search fails, confirm that Places API (New) is enabled in the same Google Cloud project as the key, billing is active, and the key's API restrictions allow Places API (New). A Firebase web configuration key is not automatically authorized to use Places.

## Brevo SMTP setup

1. Create a Brevo account.
2. Verify your sender email/domain.
3. Generate an SMTP key in Brevo (this is different from an API key).
4. Configure the SMTP host, port, login, and SMTP key in the server's environment variables.
5. Set `MAIL_FROM` to your verified sender address.

## Important limitations and compliance

- Google Places does not normally return business email addresses. This project only looks for email addresses published on the business's public website.
- A missing website in Google Places means "no website listed", not proof that the business has no website.
- Website checks are basic technical signals, not a full design or accessibility audit.
- Review all leads and email drafts before sending. Send only where you have a valid legal basis, comply with applicable privacy and anti-spam laws, identify yourself accurately, and honor opt-out requests. Do not use this as an indiscriminate bulk-email tool.
- This starter does not persist leads or maintain a durable suppression list. Add a database-backed suppression/consent workflow before production use.
- Website fetching includes basic private-network URL blocking, but production deployments should add hardened DNS pinning/redirect validation, rate limiting, authentication, logging, and abuse controls.
- Google Places pagination and result limits are controlled by Google. `maxResults` is capped at 50 in this starter.
# LeadFinder-Backend-
