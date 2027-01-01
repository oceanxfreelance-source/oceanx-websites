/** Where to go after signing in. Only our own pages are followed. */
export const safeNext = (next: unknown) => (typeof next === "string" && /^\/(admin|dashboard|reset-password)(\/[\w/-]*)?$/.test(next) ? next : "/admin/dashboard");
