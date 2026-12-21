# Hobson Agent

A phone app (PWA) that shows one hot lead, why they're hot, a big **Call** button, and a **Text** button with three ready-to-send messages. "More info" opens the full list at `/dashboard`.

## Hot-lead rules (src/lib/hot.ts)
A lead is hot when, since the last time you called or texted them:
1. they viewed the **same property 3+ times within 24 hours**, or
2. they **shared a listing within the last 48 hours**, or
3. they clicked the **mortgage pre-qualification** button within the last 48 hours.

The brief shows at most **3** leads, most urgent first (prequal, then share, then repeat views). A lead you already called/texted disappears until NEW qualifying activity happens. Tests: `npx tsx src/lib/hot.test.ts`.

Calls and texts are logged only after you confirm ("Did you call Jennifer? Yes / No") when you come back to the app. "Yes" saves it and writes a note to the contact in GoHighLevel.

## Setup (Vercel > the project > Settings > Environment Variables)
Add these for **Preview** and **Production**, then redeploy:

| Name | What it is |
|---|---|
| `APP_PASSCODE` | Optional passcode to open the app. **Leave unset or empty to run open** (no PIN screen). Set a value to require the unlock screen. |
| `DATABASE_URL` | Postgres connection string (Supabase "Connection pooling" URI, or a Neon/Vercel Postgres one). Tables are created automatically. Leave unset for DEMO mode (sample data, nothing saved). |
| `EVENTS_SECRET` | Long random secret the websites/GoHighLevel send with events. |
| `GHL_API_TOKEN` | GoHighLevel Private Integration token (needs contacts/notes write access). |
| `GHL_LOCATION_ID` | Defaults to `IKnfpk7gJJJP5vsYdVt2`. |
| `NEXT_PUBLIC_AGENT_NAME` | Name on the nameplate, default "Paul Schafranick". Change it to personalise for another agent. |

Never put these values in the code or in chat. See `.env.example`.

## Sending events: `POST /api/events`
Header: `x-hobson-secret: <EVENTS_SECRET>` (or `Authorization: Bearer <EVENTS_SECRET>`). JSON body:

```json
{
  "type": "view",
  "contactId": "GHL contact id",
  "email": "lead@example.com",
  "phone": "561-555-0100",
  "name": "Lead Name",
  "propertyId": "mls-12345",
  "propertyLabel": "14 Boca Bridges Way",
  "site": "pbrealestatepros.com",
  "sharedWith": "a friend",
  "at": "2026-12-20T14:00:00Z"
}
```
- `type`: `view`, `share`, `mortgage-prequal`, or `lead` (just creates/updates the lead).
- Identify the lead with **any one** of `leadId`, `contactId`, `email`, `phone`. Unknown contacts are created automatically.
- `propertyId` or `propertyLabel` is required for `view` and `share` (same property = same id/label).
- GoHighLevel-style keys (`contact_id`, `full_name`, `contact.{id,email,phone,name}`) are accepted.

Example:
```bash
curl -X POST https://YOUR-APP.vercel.app/api/events \
  -H "Content-Type: application/json" -H "x-hobson-secret: $EVENTS_SECRET" \
  -d '{"type":"mortgage-prequal","email":"lead@example.com","site":"pbrealestatepros.com"}'
```

## Install on the phone
Open the preview/production URL in Chrome (unlock first if `APP_PASSCODE` is set), then menu > **Add to Home screen**. The icon is the gold nameplate.
