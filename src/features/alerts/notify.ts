export type Permission = NotificationPermission | 'unsupported';

// Browsers offer notifications only on https and localhost
export const getPermission = (): Permission => ('Notification' in window ? Notification.permission : 'unsupported');

/** Asks once; browsers want this in answer to a click. */
export async function askPermission() {
  if (getPermission() === 'default') await Notification.requestPermission();
}

/** Shows a system notification, when allowed. The banner on the map shows the same. */
export function notify(title: string, body: string, onClick: () => void) {
  if (getPermission() !== 'granted') return;

  try {
    const notification = new Notification(title, { body, icon: '/logo.svg' });
    notification.onclick = () => {
      window.focus();
      notification.close();
      onClick();
    };
  } catch {
    // Chrome on Android only allows them from a service worker
  }
}
