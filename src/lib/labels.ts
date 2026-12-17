/**
 * Names shown in the admin app. Enquiry types and services use the website's wording (exposphere-web
 * src/content/enquiry.ts and services.ts); keep them in step if the website changes them.
 */
const TYPES: Record<string, string> = {
  EVENT: "Event enquiry",
  PROPOSAL: "Proposal request",
  EXISTING_PROJECT: "Existing project / client enquiry",
  PARTNERSHIP: "Partnership / collaboration",
  GENERAL: "General enquiry",
};

const SERVICES: Record<string, string> = {
  "exhibitions-trade-shows": "Exhibitions & Trade Shows",
  "corporate-events": "Corporate Events",
  "luxury-weddings": "Luxury Weddings",
  "concerts-entertainment": "Concerts & Entertainment",
  "brand-activations": "Brand Activations",
  "festival-cultural-events": "Festival & Cultural Events",
  "fashion-shows": "Fashion Shows",
  "sports-events": "Sports Events",
};

const STATUSES: Record<string, string> = {
  NEW: "New",
  IN_PROGRESS: "In progress",
  CONTACTED: "Contacted",
  CLOSED: "Closed",
  SPAM: "Spam",
};

export const enquiryTypeOptions = Object.entries(TYPES).map(([value, label]) => ({ value, label }));
export const serviceOptions = Object.entries(SERVICES).map(([value, label]) => ({ value, label }));
export const statusOptions = Object.entries(STATUSES).map(([value, label]) => ({ value, label }));

export const enquiryTypeLabel = (value: string) => TYPES[value] ?? value;
export const serviceName = (slug: string | null | undefined) => (slug ? (SERVICES[slug] ?? slug) : "—");
export const statusLabel = (value: string) => STATUSES[value] ?? value;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "16 Dec 2026, 14:30" in India time (TC-4.4-01), whatever the computer's own time zone. */
export function formatIst(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day} ${MONTHS[Number(parts.month) - 1]} ${parts.year}, ${parts.hour}:${parts.minute}`;
}
