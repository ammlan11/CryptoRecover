/**
 * Cookie names and the Secure flag, shared by both apps.
 *
 * On the live site every sign-in cookie uses the __Host- prefix and Secure: the browser only
 * accepts it over HTTPS, for this exact host. Safari refuses Secure cookies on
 * http://localhost, so `npm run dev` uses plain names without Secure. Production builds
 * (including CI's browser tests) always use the strict form.
 */
export const SECURE_COOKIES = process.env.NODE_ENV === "production";

/** "__Host-sid" on the live site, "kt-sid" on your own computer. */
export function hostCookie(name: string): string {
  return SECURE_COOKIES ? `__Host-${name}` : `kt-${name}`;
}
