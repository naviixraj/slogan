const SW_VERSION = "2026.12.07-7";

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
        title: "Exam Unlocked — SLOGON ACADEMY",
        body: "Your scheduled examination is now available. Tap to begin.",
        url: "/tests",
        tag: "slogon-exam-unlock"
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
            icon: "/assets/images/icon-512.png?v=5",
            badge: "/assets/images/icon-512.png?v=5",
            tag: payload.tag || "slogon-exam-unlock",
            renotify: true,
            data: { url: payload.url || "/tests" }
        })
    );
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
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
