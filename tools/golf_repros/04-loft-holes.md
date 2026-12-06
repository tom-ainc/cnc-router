# Support loft regions with inner wires

Type: API limitation  
Status: Filed as [ENG-950](https://linear.app/ai-nc/issue/ENG-950/support-loft-regions-with-inner-wires) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/loft_holes.py`

An annular profile lofted between Z=0 and Z=10 raises
`UnsupportedError: loft: lofting regions with holes is not supported yet`.

The pinion workaround lofts a solid outline and drills its bore afterward.
The repro displays a red reference extrusion when the direct loft fails, and
a green solid-loft-plus-hole workaround to its right. The reference is labelled
as an extrusion; it is not presented as a successful loft.

Minimal example:

```python
section = Sketch.circle(10) - Sketch.circle(5)
Part.loft([section, section.moved(Location.translation(0, 0, 10))],
          match_curves=True)
```

## Requested behavior and acceptance

Loft profiles with matching inner wires while preserving cavities. Cover
translated annuli first, then rotated sections, multiple holes, and clear
errors when wire topology changes.

## Router source

- [cnc/parts/pinion.py](../../cnc/parts/pinion.py)

## Retest on 0.1.0.dev20261203064723

The direct annular loft still fails. The message is now `loft_with: lofting regions with holes is not supported yet`.

## Independent agent trial

The [independent hollow-sleeve trial](blind_trials/hollow/REPORT.md)
first attempted annular sections and hit the same unsupported-holes error.
It then used an outer loft minus an extended inner loft and validated volume,
end boundaries, and the open core. No existing workaround was shown to the agent.
