import "server-only";
import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

// Notifications of the customer app (D-091): free web push (VAPID keys, no provider). Sent only from real
// events: a booking confirmed, the day-before reminder, a message from the team, a workshop job ready,
// an offer to answer. Without keys in the environment nothing is sent and the app says notifications are off.

export type PushTopic = "trips" | "boat" | "messages";
export const PUSH_TOPICS: { key: PushTopic; label: string; text: string }[] = [
  { key: "trips", label: "Trips", text: "Booking confirmed or changed, and a reminder the day before" },
  { key: "boat", label: "My boat", text: "Workshop job ready, an offer to answer" },
  { key: "messages", label: "Messages", text: "A reply from our team" },
];

export const pushPublicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";
const ready = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
export const pushReady = ready;

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:no-reply@elicheradicelb.com", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

/** Send to every device of the customer that wants this topic. Never throws: a notification must not break the action that sent it. */
export async function notifyCustomer(customerId: string | null | undefined, topic: PushTopic, message: { title: string; body: string; url: string }) {
  if (!customerId || !ready()) return 0;
  try {
    configure();
    const subs = await prisma.pushSubscription.findMany({ where: { customerId, topics: { has: topic } } });
    let sent = 0;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...message, tag: topic }), { TTL: 60 * 60 * 24 });
          sent++;
        } catch (e) {
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
        }
      }),
    );
    return sent;
  } catch {
    return 0;
  }
}

/** The customer's app address for a path, signed in by their portal token. */
export async function appUrl(customerId: string, path = "") {
  const c = await prisma.customer.findUnique({ where: { id: customerId }, select: { portalToken: true } });
  return c?.portalToken ? `/p/${c.portalToken}${path}` : "/p/start";
}
