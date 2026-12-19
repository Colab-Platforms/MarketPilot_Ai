const SDK_URL = 'https://sdk.cashfree.com/js/v3/cashfree.js';

interface CashfreeCheckout {
  checkout: (options: { paymentSessionId: string; redirectTarget: '_self' }) => Promise<unknown>;
}
type CashfreeFactory = (config: { mode: 'sandbox' | 'production' }) => CashfreeCheckout;

declare global {
  interface Window {
    Cashfree?: CashfreeFactory;
  }
}

let loading: Promise<CashfreeFactory> | null = null;

// Cashfree's own script, loaded only when someone is about to pay, so no package is added.
function loadSdk(): Promise<CashfreeFactory> {
  if (window.Cashfree) return Promise.resolve(window.Cashfree);
  loading ??= new Promise<CashfreeFactory>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => (window.Cashfree ? resolve(window.Cashfree) : reject(new Error('Cashfree did not load')));
    script.onerror = () => {
      loading = null;
      reject(new Error('Cashfree did not load'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

// Sends the browser to Cashfree's payment page; it comes back to /billing/return.
export async function openCashfreeCheckout(paymentSessionId: string, mode: 'sandbox' | 'production'): Promise<void> {
  const cashfree = (await loadSdk())({ mode });
  await cashfree.checkout({ paymentSessionId, redirectTarget: '_self' });
}
