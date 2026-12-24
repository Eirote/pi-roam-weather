import { defineFacet, obj, opt, str, withTicks } from "@earendil-works/pi-roam/v1";
import { defineTool, thingHarness } from "@earendil-works/pi-roam/v1/worker/harness";
import { Location, period } from "./contract.ts";
const answer = (text: string) => ({ output: [{ type: "text" as const, text }] });
export default defineFacet((_, self) => {
  thingHarness(self, Location, (things) => {
    if (!things.some((t) => t.granted.has("use"))) return {};
    function visible() {
      return things.flatMap((t) => {
        if (t.ref.state.value.kind !== "live") return [];
        const ref = withTicks(t.ref, "use");
        return ref ? [{ name: t.ref.name.value, depth: t.depth, preferred: ref.preferred.value, ref }] : [];
      });
    }
    const list = () => answer(JSON.stringify(visible().map(({ name, preferred }) => ({ name, preferred }))));
    return {
      tools: [
        defineTool({
          name: "list_weather_locations",
          direct: true,
          callers: ["model"],
          scope: "main",
          description: "Named weather locations available here. Never infer coordinates.",
          parameters: obj({}),
          execute: async () => list(),
        }),
        defineTool({
          name: "get_weather",
          direct: true,
          callers: ["model"],
          scope: "main",
          parameters: obj({ period, location: opt(str({ min: 1, max: 200 })) }),
          description:
            "MET Norway forecast in local time. Omit location for default. Use tomorrow for rain tomorrow. Missing intervals are unknown. Mention stale data. Do not equate snow with rain. Only quote supplied probabilities. Credit MET Norway.",
          execute: async ({ period, location }, _, ctx) => {
            let candidates = visible();
            if (location)
              candidates = candidates.filter((t) => t.name.toLowerCase() === location.toLowerCase());
            else if (candidates.some((t) => t.preferred)) candidates = candidates.filter((t) => t.preferred);
            const depth = Math.min(...candidates.map((t) => t.depth));
            const matches = candidates.filter((t) => t.depth === depth);
            if (matches.length !== 1)
              return answer("Missing or ambiguous weather location. Ask which saved location to use.");
            const { name, ref } = matches[0];
            return answer(
              JSON.stringify({ location: name, forecast: JSON.parse(await ref.forecast({ period }, ctx)) }),
            );
          },
        }),
      ],
    };
  });
});
