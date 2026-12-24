import "./mock.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { BACKGROUND_CONTEXT as ctx, Workspace, until } from "@earendil-works/pi-roam/v1";
import { testServer, testHarness, TEST_MODEL_PROVIDER, owner } from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxToolCall, fauxText } from "@earendil-works/pi-roam/v1/worker";
import { initial } from "../config.ts";
import { Location } from "../contract.ts";
test("agent direct lookup with native grants", async (t) => {
  const plugins = [process.cwd()];
  const s = await testServer({ plugins: [...plugins, TEST_MODEL_PROVIDER] }, ctx);
  let h;
  t.after(async () => {
    try {
      await h?.close(ctx);
    } finally {
      await s.close(ctx);
    }
  });
  h = await testHarness(s, { plugins }, ctx);
  const principal = await owner(s, ctx);
  const id = await s.host.root(
    async (root) => {
      const w = await root.get(Workspace, { workspace: h.workspace });
      await until(w.state, () => w.makeThing !== undefined, root);
      return (
        await w.makeThing(
          {
            kind: Location.name,
            name: "Berlin",
            input: { ...initial, latitude: "52.52", longitude: "13.405" },
          },
          root,
        )
      ).thing;
    },
    ctx,
    { principal },
  );
  await h.held(id, (item) => item?.granted.has("use") && !item.granted.has("edit"), ctx);
  h.respond([
    fauxAssistantMessage([fauxToolCall("get_weather", { period: "tomorrow" })], { stopReason: "toolUse" }),
    fauxAssistantMessage([fauxText("Done.")]),
  ]);
  await h.ask("Rain tomorrow?", ctx);
  const result = h.results()[0].text;
  assert.match(result, /precipitationTotal/);
  assert.doesNotMatch(result, /latitude|longitude|52\.52/);
});
