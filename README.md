# Pi Roam Weather

Independent Pi Roam plugin. No Home Assistant, API token, geocoding or background polling. Tested with Pi Roam 1.10.0. Install the checkout folder as a local plugin source. Keep that folder on a persistent mount.

## Setup

In the chosen session or project add a **Weather location** configuration. Name it Home or another unique alias, enter decimal coordinates, an optional elevation in metres, an IANA zone and units. Choose one default. Locations at a parent apply to sessions below unless hidden. For private use add to the individual session only; all voice users of that session can ask about it. Editors who are people can change settings; agents get forecast use, not coordinate/settings access. Location names, zone and forecasts are **not secret**. No coordinates belong in the repository. The server stores location configuration in Pi Roam's own data. MET Norway sees server IP and coordinates truncated to four decimal places.

When a location is visible, the main agent gets `list_weather_locations` and `get_weather({period,location?})` directly. Period: now, today (remaining hours), tomorrow, day_after_tomorrow or week. An explicit name wins; otherwise a preferred location wins, then nearest scope. Ties at equal depth require disambiguation. Avoid duplicate names. If a session bans tools, explicitly allow these two for weather only.

Local-time forecasts, not observations. Conditions, temperatures and winds are sampled; missing hourly precipitation isn't zero. The weekly view doesn't invent daily totals from sparse six-hour data. Cached in server memory until Expires, conditional GET where supported. Concurrent requests share a fetch. Provider failure may serve marked stale data issued less than six hours earlier. No agent-supplied URLs. Self-hosters should set a suitable contact in provider.ts for their own deployments per the [API terms](https://api.met.no/doc/TermsOfService).

Forecasts adapted from [MET Norway](https://api.met.no/weatherapi/locationforecast/2.0/documentation), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Converted to local dates, selected units and summaries.

Node 26: `node --test test/*.test.mjs`. With the matching Pi Roam SDK available: `node --import @earendil-works/pi-roam/v1/testing/register --test test/*.integration.mjs`. Tests use simulated forecasts.

## License

Plugin code: [MIT](LICENSE), including v0.1.0. MET Norway forecast data remains subject to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
