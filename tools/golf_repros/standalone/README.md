# Standalone Golf issue attachments

These copies contain their geometry inputs and reporting helpers. They use Golf
and the Python standard library, without the router package or custom Live UI.
Download any one Python file and run `golf run filename.py`.

- ENG-947: `pinion_loft.py`, `pinion_parametric.py`, `pinion_helical_skin.py`
- ENG-948: `rope_sweep.py`
- ENG-949: `extrude_modes.py`
- ENG-950: `loft_holes.py`
- ENG-951: `hole_mutation.py`
- ENG-952, ENG-953, ENG-954: `runner_preflight.py`

Checked against Golf 0.1.0.dev20261203064723 with the router removed from the
import path. Native execution, shown-solid validity, and diagnostic outputs
were verified with display calls captured; this was not a stock Live UI test.
The pinion comparisons and rope failure match the original reproductions.
Expected failures are caught and reported, so a zero exit status is not a fix.

The remaining issues (ENG-955–ENG-962) have relevant router Python source
attached as code-audit evidence, explicitly not as standalone reproductions.
