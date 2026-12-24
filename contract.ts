import { bool, editor, method, obj, oneOf, str, viewer } from "@earendil-works/pi-roam/v1";
import { weather } from "./plugin.ts";
export const messages = weather.messages({
  en: { title: "Weather location", use: "Look up weather", edit: "Edit location" },
});
export const Config = obj({
  latitude: str({ max: 32 }),
  longitude: str({ max: 32 }),
  altitude: str({ max: 8 }),
  zone: str({ max: 80 }),
  temperature: oneOf("°C", "°F"),
  wind: oneOf("km/h", "m/s", "mph"),
  rain: oneOf("mm", "in"),
  preferred: bool(),
});
export const period = oneOf("now", "today", "tomorrow", "day_after_tomorrow", "week");
export const Location = weather.thing("location", {
  version: 1,
  make: { atLeast: editor, for: "people" },
  input: Config,
  state: { settings: Config, preferred: bool() },
  methods: { save: method(Config), forecast: method(obj({ period }), str()) },
  ticks: {
    use: { label: messages.message("use"), atLeast: viewer, gives: ["preferred", "forecast"] },
    edit: {
      label: messages.message("edit"),
      for: "people",
      atLeast: editor,
      gives: ["settings", "save", "use"],
    },
  },
});
