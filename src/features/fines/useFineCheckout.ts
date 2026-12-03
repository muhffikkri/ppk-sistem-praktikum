import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';

import {
  createFineCheckout,
  syncFinePayment,
} from '../../services/firestore/paymentService';

/** Midtrans mengarahkan ke sini setelah pembayaran (Finish Redirect URL). */
const PAYMENT_FINISH_URL = 'ppkmobile://payment-finish';

export type FineCheckout = {
  paying: boolean;
  checking: boolean;
  error: string | null;
  pay: () => Promise<void>;
  checkStatus: () => Promise<void>;
};

/**
 * Membuka halaman Snap di sesi browser dalam aplikasi. Apa pun cara browser
 * ditutup, status dicek ulang ke worker; lunas hanya dari status Firestore.
 */
export function useFineCheckout(fineId: string): FineCheckout {
  const [paying, setPaying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = async () => {
    if (checking) return;
    setChecking(true);
    setError(null);
    const result = await syncFinePayment(fineId);
    setChecking(false);
    if (!result.ok) setError(result.message);
  };

  const pay = async () => {
    if (paying) return;
    setPaying(true);
    setError(null);
    const result = await createFineCheckout(fineId);
    if (!result.ok) {
      setPaying(false);
      setError(result.message);
      return;
    }
    try {
      await WebBrowser.openAuthSessionAsync(
        result.data.redirectUrl,
        PAYMENT_FINISH_URL,
      );
    } catch {
      setError('Halaman pembayaran tidak dapat dibuka.');
    }
    setPaying(false);
    await checkStatus();
  };

  return { paying, checking, error, pay, checkStatus };
}
