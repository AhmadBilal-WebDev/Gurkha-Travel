"use client";

import { notifications } from "@mantine/notifications";

/**
 * Derives a stable id from notification content so repeated identical
 * shows (e.g. spam-clicking validation) reuse the same notification
 * instead of stacking. Explicit `id` is left unchanged.
 */
function getDedupeId(notification) {
  if (notification?.id) return notification.id;

  const title =
    typeof notification?.title === "string" || typeof notification?.title === "number"
      ? String(notification.title)
      : "";
  const message =
    typeof notification?.message === "string" || typeof notification?.message === "number"
      ? String(notification.message)
      : null;

  // Non-string messages (React nodes) cannot be keyed reliably — allow stacking
  if (message === null) return undefined;

  return `dedupe:${notification?.color ?? ""}|${title}|${message}`;
}

const originalShow = notifications.show.bind(notifications);

notifications.show = (notification, store) => {
  const id = getDedupeId(notification);
  return originalShow(
    id ? { ...notification, id } : notification,
    store
  );
};

/** Side-effect import: patches notifications.show once for the whole app. */
export default function NotificationsDedupe() {
  return null;
}
