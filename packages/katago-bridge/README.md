# @stonemind/katago-bridge

Lets a StoneMind page use the **native KataGo on the player's own computer**. A browser can't start a program, and
KataGo has no network server, so this small bridge runs `katago analysis` and relays its JSON lines over a WebSocket on
127.0.0.1.

```bash
npm install && npm run build
```

```bash
node packages/katago-bridge/dist/cli.js --katago /path/to/katago --model kata1-b18c384nbt.bin.gz --config analysis.cfg
```

It prints a pairing link. Opening it pairs the engine bench page (on GitHub Pages) with the bridge. Run with `--help`
for every option.

## Security

- **Loopback only.** It listens on 127.0.0.1 and refuses a `Host` other than 127.0.0.1, localhost or [::1], which
  defends against DNS rebinding.
- **Allowed origins only.** By default these are `https://stenhoor.github.io`, `https://stonemind.app` and local
  development on `:8080`. Use `--origin` to change them.
- **A pairing token** (256 bits, new each time the bridge starts and valid until it stops; any number of pages may
  use it meanwhile) is required, sent in the WebSocket subprotocol list rather than the URL. The
  link carries it in the `#fragment`, which browsers never send to a server, and the page removes it from the address
  bar. Other pages on an allowed origin can't drive KataGo without it.
- **Pages are kept apart.** Each page's query ids are prefixed in the engine and restored on the way back. A page can
  terminate only its own queries: `terminate_all` becomes a terminate for each of that page's queries. Closing a page
  terminates its open queries.
- **Only KataGo's analysis actions are passed on,** plus the bridge's own `bridge_restart`. Anything else is refused.
- **`bridge_restart` changes only the thread count.** For the Engines benchmark, a paired page can restart KataGo as
  `katago benchmark` builds its engine for a thread count: `{"id":…,"action":"bridge_restart","threads":N}` (N from 1
  to 1024) restarts it with `-override-config numAnalysisThreads=1,numSearchThreadsPerAnalysisThread=,numSearchThreads=N,nnMaxBatchSize=N,minPlayoutsPerThread=0`
  (KataGo applies overrides before reading the config, and an empty value removes a key; `katago benchmark` doesn't
  cap the threads of a short search, where the analysis engine runs one of fewer than 8 playouts a thread on fewer). Without `threads`, it
  restarts KataGo with the bridge's own arguments. No other setting can be changed this way. The bridge answers
  `{"id":…,"action":"bridge_restart","ready":true}` once KataGo writes "Started, ready to begin handling requests" (its
  analysis engine's message, KataGo 1.18.2), or an error after 5 minutes or if KataGo exits first, in which case it
  starts KataGo again with its own arguments. A restart stops every page's open queries (each gets an error), and
  queries sent while it runs are refused; pages stay connected.

## The log

The bridge writes what it does to stderr: connections, restarts, everything KataGo writes to its stderr (as whole
lines), and each query as it starts and finishes, e.g. `connection 1: query bench-3 turn 0 finished, 800 visits, 41.2 s`.
It never writes the pairing token.

## Depends on

`@stonemind/engine`, for the subprotocol name. Node.js built-ins only: no outside packages, including type packages
(`src/node-shim.d.ts` declares the few Node APIs it uses).

## Used by

Players and developers running a native KataGo. `apps/engine-bench` and `apps/web` (the Engines app's native KataGo
engine) connect to it; `apps/web`'s browser tests start it with `startBridge` and `test/fake-katago.mjs`.

## Deployment

Run locally from a checkout. It is not published to npm yet.

## Development

```bash
npm run check      # typecheck, build, then node --test against a fake KataGo (test/fake-katago.mjs)
```

## Notes

- KataGo is started with `-quit-without-waiting`, so stopping the bridge doesn't wait for searches to finish.
- **Untested:** Chrome's Local Network Access permission prompt for public pages that reach localhost. Spike 0001's
  phase 1 ran the page from localhost in Edge and Firefox and saw no prompt, but couldn't see the browsers' own UI,
  and Chrome itself wasn't tested.
