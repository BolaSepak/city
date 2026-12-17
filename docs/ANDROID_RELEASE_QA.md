# FVCKTHERULES CITY — Android Release QA

## Current automated checks
Run from the repository root with Node.js 20+:

```sh
node --test tests/city-smoke.test.mjs
```

The smoke suite checks the four-club roster, 12-fixture schedule, matchday persistence, season rollover, and the trusted-origin/source checks in the City–Game bridge.

## Android manual gate (must be performed on a real device)
- [ ] Open the deployed City URL in Chrome on Android; hard-refresh and confirm the current service-worker shell loads.
- [ ] Confirm the 3D world renders, player spawns, and no boot/runtime error appears.
- [ ] Test joystick in all directions, tap-to-move, camera drag, pinch zoom, and camera mode changes.
- [ ] Enter/exit each available interior; test every furniture target, sit/stand, bed lying pose, shop purchase, work action, and door return.
- [ ] Walk/drive through Northside, Central City, Eastbank, stadiums, transport stops, and graffiti surfaces; check collision and missing geometry.
- [ ] Open Football: verify four clubs, 12 fixtures, standings, matchday simulation, transfers, supporter events, and season rollover.
- [ ] Open the embedded Game from the FTTR store; verify City profile message is sent only to the trusted Game origin, then exit and confirm City resumes at the store entrance.
- [ ] Test on a lower-memory Android device for 10 minutes; watch frame pacing, thermal throttling, memory growth, and WebGL context loss.
- [ ] Verify offline reload fallback, online reconnect behavior, and browser console/network errors.
- [ ] Confirm the production deployment serves the intended branch/commit before release.

## Release status
Automated smoke tests are provided in-repository. Android touch, visual, sustained-performance, live backend, and production deployment checks remain manual release gates; do not mark the build production-ready until every applicable box is checked.
