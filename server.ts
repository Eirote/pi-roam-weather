import { defineFacet, keyed, method, obj, str } from "@earendil-works/pi-roam/v1";
import { thingServer } from "@earendil-works/pi-roam/v1/server";
import { weather } from "./plugin.ts";
import { Config, Location } from "./contract.ts";
import { initial, validated } from "./config.ts";
import { provider } from "./provider.ts";
import { report } from "./report.ts";
const Docs = weather.document("places", {
  schema: Config,
  version: 1,
  keyed: true,
  persist: true,
  initial: () => ({ ...initial }),
  checkpointWhen: () => true,
});
const Store = weather.local("store", {
  version: 1,
  params: {},
  members: {
    places: keyed(Config),
    set: method(obj({ id: str(), config: Config })),
    clear: method(obj({ id: str() })),
  },
});
export default defineFacet((host) => {
  const load = provider();
  host.serve(Store, (_, self) => {
    const places = self.document(Docs);
    return {
      places,
      set: async ({ id, config }, ctx) => {
        const checked = validated(config);
        await places.change(
          id,
          (d) => {
            Object.assign(d, checked);
          },
          ctx,
        );
        return null;
      },
      clear: async ({ id }, ctx) => {
        await places.retire(id, ctx);
        return null;
      },
    };
  });
  thingServer(host, Location, {
    making: async ({ thing, input }, ctx) => {
      await (await ctx.get(Store, {})).set({ id: thing, config: input }, ctx);
    },
    deleted: async (thing, ctx) => {
      await (await ctx.get(Store, {})).clear({ id: thing }, ctx);
    },
    implement: ({ thing, self }) => {
      const store = self.get(Store, {}),
        value = store.places.at(thing);
      return {
        settings: () => value,
        preferred: () => self.derive([value], ([c]) => c.preferred),
        save: (config, ctx) => store.set({ id: thing, config }, ctx),
        forecast: async ({ period }) => {
          try {
            const c = value.value;
            const data = await load(c);
            return JSON.stringify(report(c, period, data, new Date()));
          } catch {
            return JSON.stringify({ available: false });
          }
        },
      };
    },
  });
});
