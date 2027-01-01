import { SITE_URL } from "./env";

/** The __Host- prefix makes browsers refuse the cookie from any other address or over plain HTTP. */
export const SESSION_COOKIE = SITE_URL.startsWith("https:") ? "__Host-oceanx" : "oceanx";
