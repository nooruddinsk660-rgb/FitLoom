/** Only allow same-site relative redirects (blocks open redirects like //evil.com). */
export const safeNext = (n?: string | null) => (n && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : "/");
