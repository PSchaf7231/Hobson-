export type LeadStage =
  | "Inquired on"
  | "Interested in"
  | "Not interested"
  | "Shown"
  | "Made offer"
  | "Offer rejected"
  | "Sent to client";

export type LeadStatus = "hot" | "warm" | "new";

export type SignalTrigger = "repeat-viewing" | "shared" | "mortgage-prequal" | "manual";

export type ContactType = "call" | "text";

export type EventType = "view" | "share" | "mortgage-prequal";

export interface ViewEvent {
  propertyId: string;
  propertyLabel: string;
  at: number;
}

export interface ShareEvent {
  propertyId: string;
  propertyLabel: string;
  sharedWith?: string;
  at: number;
}

export interface PrequalEvent {
  propertyId: string;
  propertyLabel: string;
  at: number;
}

export interface TextOption {
  label: string;
  message: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  ghlContactId: string | null;
  location: string;
  priceRange: string;
  intentTag: string;
  thumbnailInitials: string;
  stage: LeadStage;
  status: LeadStatus;
  activitySummary: string;
  hobsonNote: string;
  textOptions: TextOption[];
  triggeredBy: SignalTrigger | null;
  triggerPropertyLabel: string | null;
  viewEvents: ViewEvent[];
  shareEvents: ShareEvent[];
  prequalEvents: PrequalEvent[];
  lastActiveAt: number;
  createdAt: number;
  becameHotAt: number | null;
  lastContactType: ContactType | null;
  lastContactedAt: number | null;
}

export interface LeadEventInput {
  // Any one of these identifies the lead; they are tried in this order.
  leadId?: string;
  contactId?: string;
  email?: string;
  phone?: string;
  name?: string;
  type: EventType;
  propertyId?: string;
  propertyLabel?: string;
  site?: string;
  sharedWith?: string;
  at?: number;
}

export interface LeadCreateInput {
  name: string;
  phone: string;
  email?: string;
  contactId?: string;
  location: string;
  priceRange?: string;
}

export interface HobsonAlert {
  leadId: string;
  name: string;
  phone: string;
  trigger: SignalTrigger;
  spokenLine: string;
  at: number;
}
