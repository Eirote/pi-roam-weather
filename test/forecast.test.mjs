import { test } from "node:test";
import assert from "node:assert/strict";
import { report } from "../report.ts";
import { initial, validated } from "../config.ts";
import { endpoint, provider } from "../provider.ts";
const berlin = { ...initial, latitude: "52.520012", longitude: "13.405" };
test("truncate not round; validate coordinates and time zone", () => {
  assert.match(endpoint({ ...berlin, longitude: "-12.34569" }), /lon=-12.3456$/);
  for (const c of [{ latitude: "91" }, { longitude: " " }, { zone: "Invalid/Zone" }])
    assert.throws(() => validated({ ...berlin, ...c }));
});
function fixture(now) {
  return {
    rows: Array.from({ length: 60 }, (_, i) => ({
      time: new Date(+now + i * 3600000).toISOString(),
      data: {
        instant: { details: { air_temperature: 0, wind_speed: 5 } },
        next_1_hours: { details: { precipitation_amount: 0.1 } },
      },
    })),
  };
}
test("date rollover, spring and autumn transitions", () => {
  for (const [iso, day, length] of [
    ["2026-12-24T23:00Z", "2026-12-26", 24],
    ["2026-03-28T15:00Z", "2026-03-29", 23],
    ["2026-10-24T15:00Z", "2026-10-25", 25],
  ]) {
    const now = new Date(iso),
      data = fixture(now),
      r = report(berlin, "tomorrow", data, now);
    assert.equal(r.date, day);
    assert.equal(r.hours.length, length);
    assert.equal(r.precipitationTotal, length / 10);
    data.rows.splice(25, 1);
    assert.equal(report(berlin, "tomorrow", data, now).precipitationTotal, null);
  }
});
test("unknown is not dry and units convert", () => {
  const now = new Date("2026-01-02T10:00Z");
  assert.equal(report(berlin, "tomorrow", {}, now).available, false);
  const r = report({ ...berlin, temperature: "°F", rain: "in" }, "now", fixture(now), now);
  assert.equal(r.temperature, 32);
  assert.equal(r.wind, 18);
  assert.equal(r.nextHourPrecipitation, 0.004);
});
test("coalescing, expiry, conditional revalidation and bounded fallback", async () => {
  let now = Date.parse("2026-01-02T10:00Z"),
    calls = 0,
    modified;
  const lookup = provider(
    async (url, { headers }) => {
      calls++;
      if (calls > 2) throw Error("offline");
      const stamp = new Date(now).toUTCString();
      if (calls === 2) {
        modified = headers.get("If-Modified-Since");
        return new Response(null, { status: 304 });
      }
      return Response.json(
        { properties: { timeseries: fixture(now).rows, meta: { updated_at: stamp } } },
        { headers: { Expires: new Date(now + 3600000).toUTCString(), "Last-Modified": stamp } },
      );
    },
    () => now,
  );
  await Promise.all([lookup(berlin), lookup(berlin)]);
  now += 120000;
  await lookup(berlin);
  assert.equal(calls, 1);
  now += 3600000;
  await lookup(berlin);
  assert.equal(calls, 2);
  assert.ok(modified);
  now += 3600000;
  assert.equal((await lookup(berlin)).stale, true);
  now += 6 * 3600000;
  assert.equal((await lookup(berlin)).rows, undefined);
});
