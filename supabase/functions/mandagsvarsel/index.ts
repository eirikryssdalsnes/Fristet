// Sender mandagsvarselet til telefonene som skal ha det. Kalles av databasen (se supabase/varsel.sql).
//
// Varselet har ikke noe innhold. Teksten står i sw.js, så ingenting om økonomien din går
// gjennom Apple eller Google. Nøkkelparet lages første gang funksjonen kjører, og ligger
// kryptert i Vault. Den offentlige delen står i js/sync/config.js.

import postgres from "npm:postgres@3.4.5";

const KEY_NAME = "mandagsvarsel_vapid";
const CONTACT = "https://eirikryssdalsnes.github.io/Fristet/";
const DAY_S = 86400;
const ALGORITHM = { name: "ECDSA", namedCurve: "P-256" };

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false });

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const encode = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));
const fromBase64url = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function secret(name: string): Promise<string | undefined> {
  const [row] = await sql`select decrypted_secret from vault.decrypted_secrets where name = ${name}`;
  return row?.decrypted_secret;
}

async function loadKey(): Promise<JsonWebKey> {
  const saved = await secret(KEY_NAME);
  if (saved) return JSON.parse(saved);
  const pair = await crypto.subtle.generateKey(ALGORITHM, true, ["sign", "verify"]) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  await sql`select vault.create_secret(${JSON.stringify(jwk)}, ${KEY_NAME})`;
  return jwk;
}

/** Den offentlige nøkkelen slik nettleseren vil ha den: 0x04, x og y. */
const publicKey = (jwk: JsonWebKey) =>
  base64url(new Uint8Array([4, ...fromBase64url(jwk.x!), ...fromBase64url(jwk.y!)]));

/** Signaturen som viser push-tjenesten at varselet kommer fra Fristet (VAPID, RFC 8292). */
async function authorization(endpoint: string, jwk: JsonWebKey) {
  const key = await crypto.subtle.importKey("jwk", jwk, ALGORITHM, false, ["sign"]);
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + DAY_S / 2, sub: CONTACT };
  const unsigned = `${encode({ typ: "JWT", alg: "ES256" })}.${encode(claims)}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(unsigned));
  return `vapid t=${unsigned}.${base64url(new Uint8Array(signature))}, k=${publicKey(jwk)}`;
}

/** Sender til én telefon. Returnerer statuskoden, eller 0 når tjenesten ikke svarte. */
async function send(endpoint: string, jwk: JsonWebKey) {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: await authorization(endpoint, jwk), TTL: String(DAY_S), Urgency: "normal" },
    });
    await response.body?.cancel();
    if (response.ok) {
      await sql`update public.push_subscriptions set sent_on = (now() at time zone 'Europe/Oslo')::date where endpoint = ${endpoint}`;
    } else if (response.status === 404 || response.status === 410) {
      await sql`delete from public.push_subscriptions where endpoint = ${endpoint}`; // slått av på telefonen
    }
    return response.status;
  } catch {
    return 0;
  }
}

Deno.serve(async (request) => {
  const token = await secret("mandagsvarsel_token");
  if (!token || request.headers.get("x-token") !== token) return new Response(null, { status: 401 });
  const jwk = await loadKey();
  const due = await sql`select endpoint from private.push_due()`;
  const statuses = await Promise.all(due.map(({ endpoint }) => send(endpoint, jwk)));
  return Response.json({ publicKey: publicKey(jwk), statuses });
});
