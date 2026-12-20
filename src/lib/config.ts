// Everything agent-specific lives here so the app can be personalised for another
// agent by changing environment variables only.
const fullName = process.env.NEXT_PUBLIC_AGENT_NAME?.trim() || "Paul Schafranick";

export const AGENT_NAME = fullName;
export const AGENT_FIRST_NAME = process.env.NEXT_PUBLIC_AGENT_FIRST_NAME?.trim() || fullName.split(" ")[0];

// GoHighLevel: notes are written to the lead's contact. The token is a Private
// Integration token for this location and must only ever be set as an env var.
export const GHL_LOCATION_ID = process.env.GHL_LOCATION_ID?.trim() || "IKnfpk7gJJJP5vsYdVt2";
