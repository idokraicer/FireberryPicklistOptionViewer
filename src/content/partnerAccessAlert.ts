/**
 * Small on-screen warning that partner access to the connected customer account is about to expire.
 * The request goes to the page's own origin, so the browser attaches the session cookie by itself;
 * the cookie is never read, stored or sent anywhere else.
 */
const ENDPOINT = '/api/v3/settings/security/partner-access';
// Kept in the site's localStorage on purpose: every environment login clears it, so the alert returns.
const CLOSED_KEY = 'fireberry-partner-access-alert-closed';
const WARN_DAYS = 14;
const HIDE_AFTER_MS = 5000;

const dayNumber = (date: Date): number =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

/** The alert text, or null when there is nothing to warn about. */
export function expiryMessage(expiration: Date, now: Date): string | null {
  const days = dayNumber(expiration) - dayNumber(now);
  if (!(days <= WARN_DAYS)) return null; // An invalid date gives NaN and ends here too.
  const date = expiration.toLocaleDateString('en-GB'); // dd/mm/yyyy, as on Fireberry's partner access screen.
  if (expiration <= now) return `גישת השותף פגה ב-${date}`;
  const when = days === 0 ? 'היום' : days === 1 ? 'מחר' : days === 2 ? 'בעוד יומיים' : `בעוד ${days} ימים`;
  return `גישת השותף תפוג ${when} (${date})`;
}

function showAlert(message: string, onClose: () => void): void {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { all: initial; position: fixed; bottom: 14px; left: 24px; z-index: 2147483000; max-width: calc(100vw - 48px); }
      button { position: absolute; left: 9px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: #6B7280; font: 22px/1 Arial, sans-serif; cursor: pointer; }
      button:hover { background: #F3F4F6; color: #42474F; }
      button:active { background: #E5E7EB; }
      button:focus-visible { outline: 2px solid #BC8419; }
      @media print { :host { display: none; } }
    </style>
    <div dir="rtl" role="alert" style="position: relative; box-sizing: border-box; margin: 10px 0; padding: 20px 48px; border: 1px solid #BC8419; border-radius: 10px; background: #FFFFFF; box-shadow: 0 3px 10px rgba(32,41,56,.025); font-family: Arial, sans-serif; color: #42474F;">
      <span aria-hidden="true" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 8px; background: #FFF7E5; color: #BC8419; font-size: 21px; font-weight: bold;">⚠&#xFE0E;</span>
      <div data-message style="text-align: center; font-size: 15px; font-weight: 500; line-height: 1.65; overflow-wrap: break-word;"></div>
      <button type="button" aria-label="סגירה" title="סגירה">×</button>
    </div>`;
  root.querySelector('[data-message]')!.textContent = message;
  root.querySelector('button')!.addEventListener('click', () => { host.remove(); onClose(); });
  document.body.appendChild(host);
  setTimeout(() => host.remove(), HIDE_AFTER_MS);
}

/** Runs once per page load. Any failure leaves the page as it is. */
export async function checkPartnerAccess(): Promise<void> {
  if (/^\/app\/(?:login|partneraccess)(?:\/|$)/i.test(location.pathname)) return;
  try {
    const response = await fetch(ENDPOINT, { credentials: 'include', cache: 'no-store' });
    if (!response.ok) {
      console.warn('Fireberry partner access check failed with status', response.status);
      return;
    }
    const { email, accessExpirationDate } = await response.json();
    if (!email || !accessExpirationDate) return; // No partner access was granted in this account.
    const message = expiryMessage(new Date(accessExpirationDate), new Date());
    if (!message || localStorage.getItem(CLOSED_KEY) === accessExpirationDate) return;
    showAlert(message, () => localStorage.setItem(CLOSED_KEY, accessExpirationDate));
  } catch (error) {
    console.warn('Fireberry partner access check failed', error);
  }
}
