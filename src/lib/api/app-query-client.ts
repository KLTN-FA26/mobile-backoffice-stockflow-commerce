import { makeQueryClient } from "./query-client";

/**
 * The app's query client: the web's (`query-client.ts`, verbatim) plus one mobile decision — mutations run whatever
 * NetInfo says (`networkMode: "always"`, api-conventions §3.3 option (b), chosen by the owner 2026-11-30). TanStack's
 * default pauses a mutation while offline: the station's button spun, later scans were dropped by its busy guard and
 * the request went out on its own minutes later. Now the network error comes back at once and the station offers
 * "Gửi lại lần quét này". Queries keep the default (a list waits for the connection).
 */
export function makeAppQueryClient() {
  const client = makeQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    ...defaults,
    mutations: { ...defaults.mutations, networkMode: "always" },
  });
  return client;
}
