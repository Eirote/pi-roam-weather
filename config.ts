export const initial = {
  latitude: "",
  longitude: "",
  altitude: "",
  zone: "Europe/Berlin",
  temperature: "°C",
  wind: "km/h",
  rain: "mm",
  preferred: false,
};
export type Settings = typeof initial;
export function problem(c: Settings) {
  for (const [key, max] of [
    ["latitude", 90],
    ["longitude", 180],
  ] as const) {
    const s = c[key].trim();
    if (!/^-?\d+(\.\d+)?$/.test(s) || Math.abs(Number(s)) > max)
      return `Enter ${key} between −${max} and ${max} in decimal degrees.`;
  }
  if (c.altitude !== "" && (!/^-?\d+$/.test(c.altitude) || +c.altitude < -500 || +c.altitude > 9000))
    return "Elevation must be whole metres between −500 and 9000.";
  if (!c.zone) return "Enter a time zone.";
  try {
    new Intl.DateTimeFormat("en", { timeZone: c.zone });
  } catch {
    return "Use a time zone such as Europe/Berlin.";
  }
}
export function validated(c: Settings) {
  const issue = problem(c);
  if (issue) throw Error(issue);
  const truncate = (s: string) => String(Number(s.trim().replace(/(\.\d{4})\d+$/, "$1")));
  return { ...c, latitude: truncate(c.latitude), longitude: truncate(c.longitude) };
}
