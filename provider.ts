import { validated, type Settings } from "./config.ts";
const agent = "PiRoamWeather/0.1 (https://github.com/Eirote)";
export function endpoint(input: Settings) {
  const c = validated(input);
  const params = new URLSearchParams({ lat: c.latitude, lon: c.longitude });
  if (c.altitude) params.set("altitude", c.altitude);
  return "https://api.met.no/weatherapi/locationforecast/2.0/complete?" + params;
}
type Entry = { rows?: any[]; updated?: string; expires: number; modified?: string; stale?: boolean };
export function provider(request = fetch, clock = Date.now) {
  const cache = new Map<string, Entry>();
  const pending = new Map<string, Promise<Entry>>();
  async function refresh(url: string, old?: Entry): Promise<Entry> {
    try {
      const headers = new Headers({ "User-Agent": agent, Accept: "application/json" });
      if (old?.modified) headers.set("If-Modified-Since", old.modified);
      const r = await request(url, { headers, signal: AbortSignal.timeout(5500), redirect: "error" });
      const expires = Math.max(
        clock() + 60000,
        Date.parse(r.headers.get("expires") || "") || clock() + 900000,
      );
      if (r.status === 304 && old?.rows) return { ...old, expires, stale: false };
      if (!r.ok) throw Error();
      const { timeseries: rows, meta } = (await r.json()).properties;
      if (!Array.isArray(rows) || !rows.length || !Number.isFinite(Date.parse(meta.updated_at)))
        throw Error();
      return {
        rows,
        updated: new Date(meta.updated_at).toISOString(),
        expires,
        modified: r.headers.get("last-modified") || undefined,
      };
    } catch {
      const expires = clock() + 60000;
      if (old?.rows && clock() - Date.parse(old.updated!) < 6 * 3600000)
        return { ...old, expires, stale: true };
      return { expires };
    }
  }
  return (c: Settings) => {
    const url = endpoint(c),
      old = cache.get(url);
    if (old && old.expires > clock()) return Promise.resolve(old);
    const running = pending.get(url);
    if (running) return running;
    const task = refresh(url, old)
      .then((v) => {
        cache.set(url, v);
        return v;
      })
      .finally(() => pending.delete(url));
    pending.set(url, task);
    return task;
  };
}
