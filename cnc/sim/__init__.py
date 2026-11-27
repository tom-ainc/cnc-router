"""The router's plant on Golf (golf_py.system), assembled in Python and run natively.

    params.py    sim_params.json with the unit of each value
    planner.py   jobs, plan() and sample() from page/sim.js; Golf trajectory pieces
    axis.py      one closed-loop stepper axis: driver, rotor, drive, carriage
    power.py     mains, 60 V supplies with their bus capacitors and the drivers' draw
    x_axis.py    the X axis with supplies X1 and X2, the column's x mode and the mains

page/sim.js stays the model the page and the checks use until the port is complete; this package
is checked against it in tests/test_sim_x_axis.py. golf_py must be a build with golf_py.system.
"""
