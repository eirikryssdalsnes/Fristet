// Mandagsvarselet om Ukens kvittering. Telefonen melder seg på her, og databasen sender
// varselet hver mandag (se supabase/varsel.sql). Teksten i varselet står i sw.js.
//
// iOS krever at appen ligger på hjemskjermen, og at spørsmålet om varsler kommer rett fra et trykk.

import * as api from './api.js';
import { PUSH_KEY } from './config.js';

export const isSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const isBlocked = () => isSupported() && Notification.permission === 'denied';

/** Påmeldingen på telefonen, eller null. Venter ikke på service workeren, som kan mangle. */
async function current() {
  const registration = isSupported() && await navigator.serviceWorker.getRegistration();
  return registration ? registration.pushManager.getSubscription() : null;
}

export const isOn = async () => Boolean(await current());

/** Slår på varselet. Returnerer false hvis du sier nei til varsler. */
export async function turnOn(authorized) {
  // Må kalles først, før noe annet ventes på. Ellers regner ikke iOS det som et trykk.
  if (await Notification.requestPermission() !== 'granted') return false;
  // En påmelding fra før kan høre til en annen bruker, så det lages alltid en ny.
  await (await current())?.unsubscribe();
  const { pushManager } = await navigator.serviceWorker.ready;
  const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PUSH_KEY });
  try {
    await authorized(token => api.addPush(token, subscription.endpoint));
  } catch (err) {
    await subscription.unsubscribe();
    throw err;
  }
  return true;
}

/** Slår av varselet. Rekker ikke beskjeden frem, fjerner serveren adressen ved neste sending. */
export async function turnOff(authorized) {
  const subscription = await current();
  if (!subscription) return;
  await subscription.unsubscribe();
  await authorized(token => api.removePush(token, subscription.endpoint)).catch(() => {});
}
