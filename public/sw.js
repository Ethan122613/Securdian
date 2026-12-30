
importScripts("/controller/controller.sw.js");

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Preserve Scramjet proxy routing.
self.addEventListener("fetch", (event) => {
  if (self.$scramjetController.shouldRoute(event)) {
    event.respondWith(
      self.$scramjetController.route(event)
    );
  }
});

// Display browser notifications.
self.addEventListener("message", (event) => {
  const data = event.data;

  if (!data || data.type !== "SECURDIAN_NOTIFICATION") {
    return;
  }

  const title = String(data.title || "Securdian");
  const options = {
    body: String(data.body || ""),
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    tag: String(data.tag || "securdian-notification"),
    data: {
      url: data.url || "/"
    },
    renotify: false
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

// Handle notification clicks.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  ).href;

  event.waitUntil(
    self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    }).then(async (clients) => {
      for (const client of clients) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.focus();

          if (client.navigate) {
            await client.navigate(targetUrl);
          }

          return;
        }
      }

      return self.clients.openWindow(targetUrl);
    })
  );
});
