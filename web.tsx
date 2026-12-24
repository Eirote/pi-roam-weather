import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
  thingPage,
  DescriptionIcon,
  useMakeState,
  useWatch,
  useAction,
  ErrorLine,
} from "@earendil-works/pi-roam/v1/web";
import { Button, Input, Stack } from "@earendil-works/elanor-react";
import { useState } from "react";
import { Location, messages } from "./contract.ts";
import { initial, problem } from "./config.ts";
function Fields({ value, set, disabled }) {
  const change = (key, v) => set({ ...value, [key]: v });
  return (
    <Stack gap="small">
      <small>
        Enter decimal degrees (north and east positive). Coordinates are truncated to four decimals and sent
        to MET Norway for lookups. Agents see the name and local forecast, not the coordinates.
      </small>
      {Object.entries({
        latitude: "Latitude",
        longitude: "Longitude",
        altitude: "Elevation in metres (optional)",
        zone: "Time zone",
      }).map(([k, label]) => (
        <label key={k}>
          {label}
          <Input disabled={disabled} value={value[k]} onChange={(e) => change(k, e.currentTarget.value)} />
        </label>
      ))}
      {Object.entries({ temperature: ["°C", "°F"], wind: ["km/h", "m/s", "mph"], rain: ["mm", "in"] }).map(
        ([k, opts]) => (
          <label key={k}>
            {{ temperature: "Temperature", wind: "Wind speed", rain: "Precipitation" }[k]}{" "}
            <select disabled={disabled} value={value[k]} onChange={(e) => change(k, e.currentTarget.value)}>
              {opts.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        ),
      )}
      <label>
        <input
          disabled={disabled}
          type="checkbox"
          checked={value.preferred}
          onChange={(e) => change("preferred", e.currentTarget.checked)}
        />{" "}
        Default location
      </label>
      <small>
        Forecasts adapted from{" "}
        <a href="https://api.met.no/" target="_blank" rel="noreferrer">
          MET Norway
        </a>{" "}
        ·{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
      </small>
    </Stack>
  );
}
function Make({ onState, blocked }) {
  const [value, set] = useState(initial);
  useMakeState(
    onState,
    () => (problem(value) ? { kind: "missing", line: problem(value) } : { kind: "ready", input: value }),
    [value],
  );
  return <Fields {...{ value, set }} disabled={blocked} />;
}
function Settings({ held, readOnly }) {
  const edit = held.can.edit;
  const saved = useWatch(edit?.settings);
  const [draft, set] = useState(null);
  const action = useAction(held);
  if (!saved || !edit) return null;
  const value = draft ?? saved;
  return (
    <Stack gap="small">
      <Fields {...{ value, set }} disabled={readOnly || action.pending} />
      {!readOnly && draft && (
        <>
          <small>{problem(value)}</small>
          <Button
            disabled={!!problem(value) || action.pending}
            onClick={async () => {
              const r = await action.run((ctx) => edit.save(value, ctx));
              if (r.kind === "done") set(null);
            }}
          >
            Save location
          </Button>
        </>
      )}
      <ErrorLine text={action.error} />
    </Stack>
  );
}
export default defineFacet((_, self) => {
  thingPage(self, Location, {
    title: messages.message("title"),
    icon: DescriptionIcon,
    views: [],
    configuration: true,
    make: { component: Make },
    settings: { component: Settings },
  });
  self.contribute(Translations, messages.translations);
});
