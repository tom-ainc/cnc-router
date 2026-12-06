# Stream show geometry to Live while a script is running

Type: Live API request  
Status: Filed as [ENG-955](https://linear.app/ai-nc/issue/ENG-955/stream-show-geometry-to-live-while-a-script-is-running) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

Long router builds need parts to appear as soon as they are ready. The router
implements its own transfer exports, progress manifests, per-run catalogs, and
browser polling instead of relying on the stock page for incremental geometry.

This is a code-audit finding. The visual repro scripts intentionally use that
adapter, so their live updates are not proof of stock Live streaming behavior.

Suggested upstream exercise: show one part, pause/build for several seconds,
then show another part while observing the stock Live page.

## Requested behavior and acceptance

Publish incremental geometry through a supported Live protocol with run identity,
stable part identity, completion/failure events, and progress. Do not make a
viewer disconnect abort the CAD build. Verify the first part is visible before
the second is generated.

## Router source

- [cnc/live_preview.py](../../cnc/live_preview.py)
- [tools/live/router-preview-client.js](../../tools/live/router-preview-client.js)
- [README.md](../../README.md)
