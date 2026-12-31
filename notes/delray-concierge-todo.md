# Delray Concierge: open items (Dec 30, 2026)

## Discuss tomorrow
- **Add a light sense of humor to Madison's concierge personality.** Paul liked that the
  Grok-built "Del Rey Concierge" had a slight sense of humor (visible in the screenshots he sent).
  It made the chat feel light and enjoyable, like talking with Duet. Keep it warm and subtle,
  never at the guest's expense, and never at the cost of accurate facts.

## Waiting on Paul
- ANTHROPIC_API_KEY in Vercel (pauls-a-isite), Production + Preview, then trigger a preview rebuild.
- GOOGLE_PLACES_API_KEY in Vercel, Production + Preview (restricted to Places API (New), no website restriction).
- Final name for the concierge (he dislikes "pocket concierge").
- His go-to restaurants/spots for src/lib/concierge-picks.ts.

## Next builds
- Wire up Google Places lookup and a tap-to-favorite heart on each place.
- Full-screen "their own app" version: no real estate header/menu, Madison's face as app icon,
  greets by name ("Maria's Delray Concierge"), small "a gift from Paul Schafranick" credit only.
- Test with the real AI before any hotel guest sees it. PR: PSchaf7231/PaulsAIsite#21.
