# Provide supported binary and JSON asset endpoints for custom Live viewers

Type: Integration API request  
Status: Filed as [ENG-959](https://linear.app/ai-nc/issue/ENG-959/provide-supported-binary-and-json-asset-endpoints-for-custom-live) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

The router stores binary geometry transfers and JSON manifests under .js
extensions because the static route accepts that extension. They are fetched
as data, never executed. It also splits batches conservatively at 12 MiB;
that number is the adapter's chosen threshold, not a claimed documented Golf limit.

This ticket comes from adapter source inspection. No stock server stress test
or exact maximum-transfer measurement was performed in this audit.

## Requested behavior and acceptance

Serve transfers and JSON using appropriate extensions/content types. Document
viewer transfer limits or expose chunked ingestion. Custom viewers should not
need to disguise binary data as scripts. Validate useful errors for oversized
single bodies as well as multi-body transfers.

## Router source

- [cnc/live_preview.py](../../cnc/live_preview.py)
- [tools/live/router-preview-client.js](../../tools/live/router-preview-client.js)
