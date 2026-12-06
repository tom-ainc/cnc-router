# Provide a direct twisted extrusion for helical pinions

Type: API and discoverability request, with a reproduced loft accuracy concern  
Status: Filed as [ENG-947](https://linear.app/ai-nc/issue/ENG-947/provide-a-direct-twisted-extrusion-for-helical-pinions) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/pinion_loft.py`

Loft the router's 20-tooth involute profile through a 15 mm face width with
`match_curves=True`. Compare approximately 3° and 0.5° rotation increments.

Both results report valid solids, but the coarse result interferes with the rack
by 0.0091–0.0104 mm³ at five positions over a tooth pitch. The finer result has
zero intersection volume at all five positions. The coarse result also extends
to about 17.4666 mm radius along X/Y versus 17.4127 mm for the fine result.

The workaround uses 40 sections instead of eight. Curve correspondence is a
suspected cause, based on the original modelling investigation; these measurements
establish distortion, not its internal kernel cause.

The viewer shows three rack/pinion pairs: coarse smooth, fine smooth, and coarse
ruled. The coarse smooth
pair also has separately selectable red interference geometry. Compare the JSON
log values; the interference is too small to assess reliably at whole-model scale.

## Modelling intent and discoverability

The user independently asked another agent, with no context from this router
work, to model a parametric helical pinion. It also chose rotated sketch sections
and a loft. That model is preserved in [pinion_parametric.py](pinion_parametric.py):

    golf run tools/golf_repros/pinion_parametric.py

It looks plausible, but appearance does not establish tooth accuracy. The
interference measurements above belong to the original loft reproduction, not
this independent model. Two attempts suggest a discoverability problem; they
do not establish how all agents model gears.

A section loft is an understandable choice with the current API. However, it
makes section count and interpolation behavior user-managed parameters for a
shape whose intended motion is simply rotation coupled to axial translation.
A generic loft need not infer that screw motion from its sections. Correct
curve correspondence alone therefore does not solve the modelling-intent problem.

Agents can stop at a successful build and plausible appearance. The API and
examples should make the direct construction easy to discover, while showing
how to check its geometry rather than relying only on solid validity.

## Requested behavior and acceptance

Provide a first-class twisted extrusion or screw-sweep operation. Illustrative
API only; this method does not currently exist:

    pinion = profile.extrude_twisted(height=FACE_WIDTH, angle=twist)

Document the axis, units, handedness, and coordinate-frame semantics. The
operation should own surface construction, caps, sewing, and validation; callers
should not need intermediate sketch planes or hundreds of sheet patches.

- At height z, preserve the input profile rotated by angle * z / height about
  the specified axis, within documented tolerances.
- Support non-convex profiles, inner wires such as a shaft bore, both hands,
  and positioned profiles. Zero twist should agree with ordinary extrusion.
- Avoid section-count-dependent changes to the intended shape. Expose any
  necessary approximation tolerance explicitly.
- Record one logical feature with its input sketch and twist parameters.
- Test intermediate cross sections, volume, bounds, and rack engagement, in
  addition to validity. Distinguish construction tolerance from tessellation
  and from approximation already present in the input involute.
- Provide a discoverable helical-gear example explaining when to use this
  operation instead of a generic loft, and how to verify the result.

Keep the original loft reproduction as a separate accuracy investigation;
its internal cause has not been established. Improving loft matching alone
would not replace the requested modelling operation.

## Router source

- [cnc/parts/pinion.py](../../cnc/parts/pinion.py)
- [tests/test_pinion.py](../../tests/test_pinion.py)

## Retest on 0.1.0.dev20261203064723

The original coarse smooth loft still produces approximately 0.0091–0.0104 mm³
of interference. This nightly adds `Part.loft(..., ruled=True)`: the coarse ruled
case has zero overlap at all five test positions, using eight sections. The
repro now displays that third case. This is a useful alternative, not proof of
an exact analytic helical tooth surface. Production geometry remains unchanged.

## Alternative without intermediate sketch planes

[pinion_helical_skin.py](pinion_helical_skin.py) constructs a helical rail at
every polygon vertex, skins each adjacent rail pair, adds planar end caps and
sews a solid. This uses ruled surfaces *between helices*, not ruled spans
*between rotated cross sections*. It provides the intended screw motion of the
sampled polygon without intermediate section sketches. Both hands are checked;
negative-pitch helix construction needs a reflection workaround in this build.

Run `golf run tools/golf_repros/pinion_helical_skin.py`. This is an alternative
construction, not evidence that the original coarse smooth-loft behavior changed.

## Why neither workaround is the desired public workflow

The sheet experiment demonstrates that the intended motion can be constructed,
but requires 520 side patches for the existing sampled profile, explicit caps
and sewing, and reflection for the opposite hand. It is a useful implementation
experiment, not an ergonomic replacement for a single modelling feature.

Conversely, `ruled=True` between rotated cross sections connects them with
straight spans. Passing sampled rack-clearance checks does not make that
construction a continuous screw sweep. Neither workaround should be presented
as the ideal default way for users or agents to specify this shape.
