const SW_VERSION = "2026.12.10-1";

self.addEventListener("install", () => {
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
    // Passive fetch listener for full Chrome WebAPK/PWA installability
});

self.addEventListener("push", (event) => {
    let payload = {
        title: "SLOGON ACADEMY • Examination Live",
        body: "Your scheduled examination is now open for candidates.",
        url: "/tests",
        tag: "slogon-exam-unlock",
        actions: [{ action: "open", title: "Open Portal" }]
    };

    try {
        if (event.data) {
            const parsed = event.data.json();
            payload = { ...payload, ...parsed };
        }
    } catch (_) {
        try {
            if (event.data) {
                payload.body = event.data.text();
            }
        } catch (_) {}
    }

    event.waitUntil(
        self.registration.showNotification(payload.title, {
            body: payload.body,
            icon: "/assets/images/icon-512.png",
            badge: "/assets/images/favicon.png",
            tag: payload.tag || "slogon-exam-unlock",
            renotify: true,
            timestamp: Date.now(),
            vibrate: [120, 60, 120],
            requireInteraction: Boolean(payload.requireInteraction),
            actions: Array.isArray(payload.actions) ? payload.actions : [{ action: "open", title: "Open Portal" }],
            data: { url: payload.url || "/tests" }
        })
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    if (event.action === "dismiss") {
        return;
    }
    const targetUrl = (event.notification.data && event.notification.data.url) || "/tests";

    event.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsArr) => {
            for (const client of clientsArr) {
                if (client.url && client.url.includes("/tests") && "focus" in client) {
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});
