# Hollow transition sleeve

Runnable definition: `sleeve.py`. Run with `golf --project /tmp/blind-golf-hollow run sleeve.py`.

Construction: ruled outer circular loft from radius 20 at (0,0,0) to radius 12 at (10,0,40), cut by a ruled inner circular loft. The inner tool extends to z=-1 and z=41 along the linear centre and radius laws, preserving radius 12 and 7 at the specified end planes and avoiding coplanar cutter caps. All sketches are parallel XY circles. Only the sleeve is shown.

Initial alternative: direct loft of annular sketches (`attempt_annular_loft.py`). It failed with `UnsupportedError: loft_with: lofting regions with holes is not supported yet`. No shell/thicken alternative was attempted: separate endpoint inside radii are clearer as a second loft.

Validation performed:

- Native validation returned no issues; 1 solid, 0 sheets, 4 faces.
- Golf CLI run succeeded, version 1 in this temporary project; part, shells, mesh and structure validation all passed, no warnings, metrics converged.
- Volume 21237.166338335617 mm^3 versus analytic 21237.166338267 mm^3 (error under 7e-8 mm^3).
- Bounds approximately (-20,-20,0) to (22,20,40) mm.
- closed_mesh(0.1,10) succeeded and returned no open edges.
- Both end faces are planar annuli with two boundary edges and areas matching pi*(20^2-12^2) and pi*(12^2-7^2).
- 101 samples on each end boundary verified its horizontal plane and constant radial distance about the prescribed centre: bottom radii 12,20; top radii 7,12, within 1e-6 mm.
- Independent radius-1 through-core loft, following the centreline from z=-1 to z=41, intersects the sleeve in zero solids.

One validation probe initially failed because the cut inner boundary reports `radius() == None` (a general curve representation). Replaced that check with the sampled radial/plane checks above; this was not a geometry construction failure.

Native validation harness: `check_native.py`; its output: `validation.txt`. The CLI produced `golf_out/v0001_hollow-transition/parts/transition-sleeve.step` and `model.golf-transfer`. Preview was explicitly skipped; no visual inspection was performed. No repository code, history, tickets, repro scripts, other agents' work, or Live state were inspected or changed.

Golf: 0.1.0.dev20261203064723, build 47e74703b9041eb38422ad1a618821a6, protocol 5, nightly. Installed Golf docs were consulted via `golf docs golf`, `golf docs golf-cad`, and `golf docs api`.
