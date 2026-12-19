export type RawParams = Record<string, string | string[] | undefined>;

export function toSearchParams(obj: RawParams) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, x));
    else if (v !== undefined) sp.set(k, v);
  }
  return sp;
}
/** Keep the current query, change some keys. Undefined or empty removes a key. */
export function withParams(base: string, current: URLSearchParams, overrides: Record<string, string | undefined>) {
  const sp = new URLSearchParams(current);
  for (const [k, v] of Object.entries(overrides)) v === undefined || v === "" ? sp.delete(k) : sp.set(k, v);
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}
