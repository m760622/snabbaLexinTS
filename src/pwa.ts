/**
 * PWA Service Worker Registration and Management
 * SnabbaLexin - Swedish-Arabic Dictionary
 */

// Define PWA related interfaces
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

// Register Service Worker (web only).
// Inside the native Capacitor app the assets are bundled: a service
// worker there only ever serves a stale UI after updates, so any
// legacy registration and cache is removed and none is registered.
import { SHELL_VERSION } from './version';
const IS_NATIVE_APP = !!(window as any).Capacitor?.isNativePlatform?.();
let swRegistration: ServiceWorkerRegistration | null = null;
let lastUpdateCheck = 0;
// تحديث تلقائي عند الفتح والعودة للمقدمة: فحص نسخة، إعادة تحميل مرة واحدة
// عند وجود أحدث مع حفظ الموضع، وحارس محاولة يمنع حلقة إعادة التحميل.
async function checkForAppUpdate() {
  if (IS_NATIVE_APP) return;
  const now = Date.now();
  if (now - lastUpdateCheck < 30000) return;
  lastUpdateCheck = now;
  try { await swRegistration?.update(); } catch {}
  try {
    const res = await fetch(`version.json?ts=${now}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const next = String(data?.version || '');
    if (!next || next === SHELL_VERSION) return;
    if (sessionStorage.getItem('snabba_update_attempted') === next) return;
    sessionStorage.setItem('snabba_update_attempted', next);
    sessionStorage.setItem('snabba_update_restore', JSON.stringify({ version: next, scrollY: window.scrollY, href: window.location.href }));
    window.location.reload();
  } catch {}
}
try {
  const raw = sessionStorage.getItem('snabba_update_restore');
  if (raw) {
    const saved = JSON.parse(raw);
    sessionStorage.removeItem('snabba_update_restore');
    if (saved?.version === SHELL_VERSION && typeof saved.scrollY === 'number') setTimeout(() => window.scrollTo(0, saved.scrollY), 350);
  }
} catch {}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForAppUpdate(); });
window.addEventListener('focus', checkForAppUpdate);
window.addEventListener('pageshow', checkForAppUpdate);
if ("serviceWorker" in navigator && IS_NATIVE_APP) {
  navigator.serviceWorker.getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => {});
  if ("caches" in window) {
    caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {});
  }
} else if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      // updateViaCache 'none': always check the shipped sw.js bytes so
      // a fixed worker replaces a poisoned one on the next open.
      const registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      swRegistration = registration;
      checkForAppUpdate();
      console.log("[PWA] ServiceWorker registered");

      // Check for updates
      registration.addEventListener("updatefound", () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        console.log("[PWA] New service worker installing...");

        newWorker.addEventListener("statechange", () => {
          if (
            newWorker.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            // New update available
            showUpdatePrompt();
          }
        });
      });
    } catch (error) {
      console.log("[PWA] ServiceWorker registration failed:", error);
    }
  });
}

// Show update prompt when new SW is available
function showUpdatePrompt() {
  const updatePrompt = document.getElementById("updatePrompt");
  if (updatePrompt) {
    updatePrompt.classList.remove("hidden");

    const updateBtn = document.getElementById("updateBtn");
    const dismissBtn = document.getElementById("dismissUpdate");

    if (updateBtn) {
      updateBtn.addEventListener("click", () => {
        // Tell SW to skip waiting and activate
        navigator.serviceWorker.controller?.postMessage({
          type: "SKIP_WAITING",
        });
        window.location.reload();
      });
    }

    if (dismissBtn) {
      dismissBtn.addEventListener("click", () => {
        updatePrompt.classList.add("hidden");
      });
    }
  }
}

// Handle offline/online status
window.addEventListener("online", () => {
  const offlineBanner = document.getElementById("offlineBanner");
  if (offlineBanner) {
    offlineBanner.classList.add("hidden");
  }
});

window.addEventListener("offline", () => {
  const offlineBanner = document.getElementById("offlineBanner");
  if (offlineBanner) {
    offlineBanner.classList.remove("hidden");
  }
});

// Check initial online status
if (!navigator.onLine) {
  const offlineBanner = document.getElementById("offlineBanner");
  if (offlineBanner) {
    offlineBanner.classList.remove("hidden");
  }
}

// PWA Install Prompt Handler
let deferredPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener("beforeinstallprompt", (e) => {
  // e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;

  // Show install button or prompt
  const installBtn = document.getElementById("installApp");
  const pwaPrompt = document.getElementById("pwa-install-prompt");

  if (installBtn) {
    installBtn.classList.remove("hidden");
    installBtn.addEventListener("click", async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log("[PWA] User response:", outcome);
        deferredPrompt = null;
        installBtn.classList.add("hidden");
      }
    });
  }

  // Show PWA install prompt after delay
  if (pwaPrompt && !localStorage.getItem("pwa-prompt-dismissed")) {
    setTimeout(() => {
      pwaPrompt.classList.remove("hidden");
    }, 5000);
  }
});

// Handle PWA prompt buttons
document.addEventListener("DOMContentLoaded", () => {
  const pwaInstallBtn = document.getElementById("pwa-install-btn");
  const pwaLaterBtn = document.getElementById("pwa-later-btn");
  const pwaPrompt = document.getElementById("pwa-install-prompt");

  if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener("click", async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log("[PWA] Install prompt outcome:", outcome);
        deferredPrompt = null;
      }
      if (pwaPrompt) pwaPrompt.classList.add("hidden");
    });
  }

  if (pwaLaterBtn) {
    pwaLaterBtn.addEventListener("click", () => {
      if (pwaPrompt) pwaPrompt.classList.add("hidden");
      localStorage.setItem("pwa-prompt-dismissed", "true");
    });
  }
});

// iOS Install Prompt
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
const isInStandaloneMode =
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as any).standalone;

if (isIOS && !isInStandaloneMode) {
  const iosPrompt = document.getElementById("iosInstallPrompt");
  if (iosPrompt && !localStorage.getItem("ios-prompt-dismissed")) {
    setTimeout(() => {
      iosPrompt.classList.remove("hidden");

      // Auto-hide with smooth fade-out after 15 seconds on iPhone
      setTimeout(() => {
        // Apply smooth fade-out transition
        iosPrompt.style.transition = 'opacity 0.5s ease-out, transform 0.5s ease-out';
        iosPrompt.style.opacity = '0';
        iosPrompt.style.transform = 'translateY(20px)';

        // Hide completely after animation completes
        setTimeout(() => {
          iosPrompt.classList.add("hidden");
          // Reset styles for potential future display
          iosPrompt.style.opacity = '';
          iosPrompt.style.transform = '';
          iosPrompt.style.transition = '';
        }, 500);
      }, 15000);
    }, 10000);

    const closeBtn = document.getElementById("closeIosPrompt");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => {
        iosPrompt.classList.add("hidden");
        localStorage.setItem("ios-prompt-dismissed", "true");
      });
    }
  }
}

console.log("[PWA] Module loaded");
