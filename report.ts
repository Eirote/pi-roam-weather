import type { Settings } from "./config.ts";
const hour = 3600000;
const rounded = (v: number) => Math.round(v * 100) / 100;
export function report(c: Settings, period: string, data: any, now: Date) {
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: c.zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const time = (ms: number) => fmt.format(ms);
  const today = time(+now).slice(0, 10);
  const date = (n: number) => new Date(Date.parse(today) + n * 24 * hour).toISOString().slice(0, 10);
  const temp = (v: number) => rounded(c.temperature === "°F" ? v * 1.8 + 32 : v);
  const wind = (v: number) => rounded(v * ({ mph: 2.23694, "km/h": 3.6, "m/s": 1 }[c.wind] || 1));
  const rain = (v: number) => (c.rain === "in" ? Math.round((v / 25.4) * 1000) / 1000 : rounded(v));
  const base = {
    source: "MET Norway · CC BY 4.0",
    issued: data.updated,
    stale: !!data.stale,
    localTime: time(+now),
    timeZone: c.zone,
    units: [c.temperature, c.wind, c.rain],
  };
  const rows = (data.rows || []).flatMap(({ time: iso, data: d }: any) => {
    const at = Date.parse(iso),
      i = d?.instant?.details,
      h = d?.next_1_hours;
    if (!Number.isFinite(at) || !Number.isFinite(i?.air_temperature) || at + hour <= +now) return [];
    const symbol = (h || d.next_6_hours)?.summary?.symbol_code?.split("_")[0];
    const amount = h?.details?.precipitation_amount,
      prob = h?.details?.probability_of_precipitation;
    return [
      {
        at,
        date: time(at).slice(0, 10),
        local: time(at).slice(11),
        temperature: temp(i.air_temperature),
        wind: Number.isFinite(i.wind_speed) ? wind(i.wind_speed) : null,
        humidity: Number.isFinite(i.relative_humidity) ? i.relative_humidity : null,
        condition: typeof symbol === "string" && /^[a-z]{2,45}$/.test(symbol) ? symbol : null,
        amount: Number.isFinite(amount) ? amount : null,
        probability: Number.isFinite(prob) ? prob : null,
      },
    ];
  });
  if (period === "now") {
    const r = rows.find((r) => r.at <= +now);
    return r
      ? {
          ...base,
          available: true,
          temperature: r.temperature,
          wind: r.wind,
          humidity: r.humidity,
          condition: r.condition,
          nextHourPrecipitation: r.amount === null ? null : rain(r.amount),
        }
      : { ...base, available: false };
  }
  function summary(day: string, detail: boolean) {
    const entries = rows.filter((r) => r.date === day);
    if (!entries.length) return { date: day, available: false };
    const temps = entries.map((r) => r.temperature),
      known = entries.filter((r) => r.amount !== null);
    const wet = known.filter((r) => r.amount > 0 || /rain|snow|sleet/.test(r.condition || ""));
    // Count actual local hours including 23/25-hour days. Do not count six-hour blocks as hourly totals.
    let expected = 0;
    for (let at = entries[0].at - 26 * hour; at < entries[0].at + 26 * hour; at += hour)
      if (at + hour > +now && time(at).startsWith(day)) expected++;
    const winds = entries.map((r) => r.wind).filter(Number.isFinite);
    return {
      date: day,
      available: true,
      sampledLow: Math.min(...temps),
      sampledHigh: Math.max(...temps),
      maxWind: winds.length ? Math.max(...winds) : null,
      conditions: [...new Set(entries.map((r) => r.condition).filter(Boolean))],
      precipitationHoursCovered: known.length,
      expectedHours: expected,
      precipitationTotal: known.length === expected ? rain(known.reduce((s, r) => s + r.amount, 0)) : null,
      wetHours: wet.map((r) => r.local),
      ...(detail
        ? {
            columns: ["hour", "temperature", "condition", "precipitation", "probabilityPercent", "wind"],
            hours: entries.map((r) => [
              r.local,
              r.temperature,
              r.condition,
              r.amount === null ? null : rain(r.amount),
              r.probability,
              r.wind,
            ]),
          }
        : {}),
    };
  }
  if (period === "week")
    return { ...base, days: Array.from({ length: 7 }, (_, i) => summary(date(i), false)) };
  return {
    ...base,
    ...summary(date(period === "tomorrow" ? 1 : period === "day_after_tomorrow" ? 2 : 0), true),
  };
}
