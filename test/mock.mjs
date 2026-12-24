const real = globalThis.fetch;
globalThis.fetch = async (url, ...args) => {
  if (!String(url).startsWith("https://api.met.no/")) return real(url, ...args);
  const time = Math.floor(Date.now() / 3600000) * 3600000;
  return Response.json({
    properties: {
      meta: { updated_at: new Date(time).toISOString() },
      timeseries: Array.from({ length: 60 }, (_, i) => ({
        time: new Date(time + i * 3600000).toISOString(),
        data: {
          instant: { details: { air_temperature: 4 } },
          next_1_hours: { details: { precipitation_amount: 0.1 } },
        },
      })),
    },
  });
};
