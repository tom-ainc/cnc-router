"""Run parameter sensitivity on the same native model as requirements and recordings."""
import json
from pathlib import Path
from tools._golf import require_simulation


def main():
    require_simulation()
    from cnc import simulation
    from cnc.sim.sensitivity import sweep
    root = Path(__file__).resolve().parent
    P = json.loads((root / 'sim_params.json').read_text())
    out = sweep(P, processes=4)
    out['execution_digest'] = out['digest']
    out['digest'] = simulation.digest(P)
    for path in (root / 'sensitivity.json', root / 'page/sensitivity.json'):
        path.write_text(json.dumps(out, indent=1))
    print(f"{len(out['rows'])} native variations in {out['seconds']} s")


if __name__ == '__main__':
    main()
