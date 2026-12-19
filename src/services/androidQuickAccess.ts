export function isNotificationQuickAccessSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationQuickAccessSupported()) return 'unsupported';
  return Notification.permission;
}

export async function triggerAndroidQuickNoteNotification(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  if (!isNotificationQuickAccessSupported()) {
    return { ok: false, reason: 'Este navegador no admite notificaciones del sistema.' };
  }

  let perm = Notification.permission;
  if (perm === 'default') {
    perm = await Notification.requestPermission();
  }
  if (perm !== 'granted') {
    return { ok: false, reason: 'Permiso de notificaciones denegado.' };
  }

  const title = 'Sinapsis · Nota rápida';
  const options: NotificationOptions = {
    body: 'Toca aquí para anotar una idea al instante.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'sinapsis-quick-note',
    requireInteraction: true,
    data: { url: '/?quick=1' },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, options);
        return { ok: true };
      }
    }
    const notif = new Notification(title, options);
    notif.onclick = () => {
      window.focus();
      window.dispatchEvent(new CustomEvent('sinapsis:open-quick-note'));
      notif.close();
    };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'No se pudo mostrar la notificación en este navegador.' };
  }
}
