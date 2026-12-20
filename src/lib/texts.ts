import { AGENT_FIRST_NAME } from "./config";
import type { Lead, SignalTrigger, TextOption } from "./types";

function firstName(name: string) {
  return name.split(" ")[0];
}

export function generateHobsonNote(lead: Pick<Lead, "name">, trigger: SignalTrigger, propertyLabel?: string | null): string {
  const first = firstName(lead.name);
  switch (trigger) {
    case "repeat-viewing":
      return `${first} has looked at ${propertyLabel ?? "the same property"} three times in the last day. That's not browsing — that's a decision forming. One call closes this loop.`;
    case "shared":
      return `${first} just shared ${propertyLabel ?? "a listing"} with someone else. People only do that when they're already picturing themselves living there.`;
    case "mortgage-prequal":
      return `${first} tapped the mortgage pre-qualification button${propertyLabel ? ` on ${propertyLabel}` : ""}. That's someone getting serious about financing. Call while it's fresh.`;
    default:
      return `${first} has been active recently and is worth a check-in today.`;
  }
}

// Three labeled quick actions, not three tones of the same message — each is a
// distinct next step the agent can send with one tap.
export function generateTextOptions(
  lead: Pick<Lead, "name" | "location">,
  trigger: SignalTrigger,
  propertyLabel?: string | null
): TextOption[] {
  const first = firstName(lead.name);
  const me = AGENT_FIRST_NAME;
  const place = propertyLabel ?? `homes in ${lead.location}`;

  const inventory: TextOption = {
    label: "Send available inventory",
    message: `${first}, it's ${me}. Since you've been looking at ${place}, I pulled a few comparable homes that are currently available — want me to send them over?`,
  };
  const viewing: TextOption = {
    label: "Offer private viewing",
    message: `Hi ${first} — ${me} here. I can set up a private showing of ${place} whenever works for you, no pressure. Want me to grab a time?`,
  };
  const layout: TextOption = {
    label: "Follow up on layout",
    message: `${first}, following up — I noticed you've been focused on ${place}. Happy to walk you through the floor plan and layout details whenever you have a few minutes.`,
  };
  const financing: TextOption = {
    label: "Offer pre-approval help",
    message: `Hi ${first} — ${me} here. I saw you were looking at financing for ${place}. I work with a lender who can get you a pre-approval quickly, no obligation. Want me to connect you?`,
  };

  return trigger === "mortgage-prequal" ? [financing, inventory, viewing] : [inventory, viewing, layout];
}
