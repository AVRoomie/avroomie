# AVRoomie

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/AVRoomie/avroomie/badge)](https://scorecard.dev/viewer/?uri=github.com/AVRoomie/avroomie)

Plan a conference room in 3D. Enter the seats or room size, and AVRoomie recommends a video bar, shows the
room, and produces a parts list and a wiring schematic.

**Use it here: https://avroomie.github.io/avroomie/**

- Compares 11 video bars from Cisco, HP Poly, Logitech and Yealink, using values from manufacturer documents
- BYOD and Microsoft Teams Rooms, with one or two displays
- 3D room with mic coverage, plus plan view and printable drawings
- Runs in the browser: no account and no AVRoomie server

Device photos load from the manufacturers' websites when you open a device card.

AVRoomie gives planning estimates. Verify the design with a certified AV integrator before buying.

## License

**The website is free for everyone to use, including for paid AV work.** You may use the plans, parts lists and
drawings it produces in your own projects and proposals.

**The code is source-available, not open source.** It is under the
[PolyForm Noncommercial License 1.0.0](LICENSE.md): you may read, run and modify it for noncommercial purposes.
Selling it, or using the code in a commercial product or service, needs a separate license from the owner.
To ask for one, [open an issue](https://github.com/AVRoomie/avroomie/issues).

Copyright (c) 2026 Jonathan Romero. See [NOTICE.md](NOTICE.md) for the required notice, earlier MIT versions and
third-party material.

AVRoomie is not affiliated with or endorsed by any manufacturer. All trademarks belong to their owners.

## Contributing

Bug reports and product data corrections are welcome as issues; please include a link to the manufacturer's source.
AVRoomie isn't accepting code contributions right now. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

```sh
npm install
npm run dev     # local site
npm test        # engine and catalog tests
npm run test:e2e  # browser tests; first run: npx playwright install --only-shell chromium
npm run lint
npm run build
```

Product data lives in `data/products/`, the recommendation and layout logic in `src/engine/`.
