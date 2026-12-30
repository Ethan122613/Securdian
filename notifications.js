export function notificationsEnabled() {
  try {
    const settings = JSON.parse(
      localStorage.getItem("securdian-settings") || "{}"
    );

    return (
      settings.notifications === true &&
      "Notification" in window &&
      Notification.permission === "granted"
    );
  } catch {
    return false;
  }
}

export async function sendBrowserNotification({
  title = "Securdian",
  body = "",
  tag = "securdian-notification",
  url = "/"
} = {}) {
  if (!notificationsEnabled()) {
    return false;
  }

  if (!document.hidden) {
    return false;
  }

  if (!("serviceWorker" in navigator)) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;

    if (!registration.active) {
      return false;
    }

    registration.active.postMessage({
      type: "SECURDIAN_NOTIFICATION",
      title,
      body,
      tag,
      url
    });

    return true;
  } catch (error) {
    console.error("[Notifications] Failed:", error);
    return false;
  }
}