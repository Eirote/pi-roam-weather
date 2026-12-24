import "./mock.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { BACKGROUND_CONTEXT as ctx } from "@earendil-works/pi-roam/v1";
import { kindServer } from "@earendil-works/pi-roam/v1/testing";
import { Location } from "../contract.ts";
import server from "../server.ts";
import { initial } from "../config.ts";
test("native location creation, persistence, settings and lookup", async (t) => {
  const n = await kindServer({ name: "eirote.weather", root: process.cwd(), server }, Location, ctx);
  t.after(() => n.close());
  const person = await n.person("Anna");
  const input = { ...initial, latitude: "52.520012", longitude: "13.405" };
  const id = await n.thingIn(n.pi, "Berlin", input);
  await n.holding(person, n.pi, id, async (ref, context) => {
    assert.equal(ref.settings.value.latitude, "52.52");
    await ref.save({ ...input, preferred: true }, context);
    const forecast = JSON.parse(await ref.forecast({ period: "tomorrow" }, context));
    assert(!("latitude" in forecast));
    assert.equal(forecast.available, true);
  });
  await n.holding(person, n.pi, id, async (ref) => assert.equal(ref.preferred.value, true));
});
