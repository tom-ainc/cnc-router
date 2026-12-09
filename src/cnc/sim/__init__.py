"""The router's plant on Golf (golf_py.system), assembled in Python and run natively.

    params.py    sim_params.json with the unit of each value
    planner.py   jobs, plan() and sample() from page/sim.js; Golf trajectory pieces
    axis.py      one closed-loop stepper axis: driver, rotor, drive, carriage
    power.py     mains, 60 V supplies with their bus capacitors and the drivers' draw
    x_axis.py    the X axis with supplies X1 and X2, the column's x mode and the mains
    structure.py the column at the head in x and z, stiffness from the live Y position
    counterweight.py  the Y counterweight on its 2:1 rope, with the block's guide drag
    tip.py       tool tip position, errors and contour
    faults.py    the reference frozen at a mains failure, the Y brake, the failure measures
    spindle.py   the spindle and its VFD; cutting.py the cut; mains.py the mains metering
    machine.py   the whole plant, every block of page/sim.js
    measures.py  page/sim.js's run measures (ME-1..ME-18) as monitors, and the job result
    run.py       run_job(P, key) and run_all(P): the jobs, in page/sim.js's result shape
    checks.py    R69-R79 from the results (page/sim.js checks())
    verify_machine.py  evidence for machine.py (tests/test_sim_machine.py) and verify(P), page/sim.js's
                 verify() on Golf: `_verify` for R80-R84 (tests/test_sim_verify.py)

This package supplies authoritative requirement results and viewer recordings. page/sim.js
is retained only as a parity reference. CAD collision sweeps remain separate from the native
lumped dynamics; no coupled contact response is claimed.
"""
