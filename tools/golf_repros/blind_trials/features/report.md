# Independent mounting-plate construction

Golf build: 0.1.0.dev20261203064723, build 47e74703b9041eb38422ad1a618821a6, protocol 5, nightly.

`plate.py` is a Golf definition script. Run `golf --project /tmp/blind-golf-features --fresh-worker run /tmp/blind-golf-features/plate.py`.

Construction: rectangle sketch extruded 8 mm; fork for machining; radius-12 circle at z=8 extruded 12 mm and fused; radius-5 through-hole drilled from z=20; four radius-2.5 through-holes drilled from z=8 at (+/-30,+/-15). A further independent reference fork is translated +100 mm in X for display. The original reference stays at its specified original coordinates.

No alternative construction was attempted or needed. No CAD operation failed. Initial validation used exact equality for the finished bounding-box minimum; it failed because the Boolean result reports z=-1.7763568394002505e-15 rather than exactly zero. This assertion was corrected to a 1e-9 mm tolerance; the model was unchanged.

Native validation (`validate.py`, results `validation.json`) passed: one valid solid each; expected finished volume 35229.55724789031 mm3; expected original/reference display volume 32000 mm3; original and display bounds; finished bounds; exact geometry diff of original reference against a freshly extruded stock is unchanged; reference has zero holes. Finished feature detection reports five Through holes: four diameter 5/depth 8 at specified XY positions, one diameter 10/depth 20 at the origin.

A real isolated Golf run completed successfully and wrote v0001_mounting-plate. Both shown parts passed part, shells, mesh, and structure validation, with no warnings. STEP assembly and per-part files plus a four-view preview were generated. No repository source, history, tickets, repro scripts, or other agents' work were consulted; no repository or existing Live state was modified. No Live server was started.
