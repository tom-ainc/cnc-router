"""Every detailed part as an item (name, part, material, kind, note, group), with its colour and mass."""

# Golf resolves direct scripts from their folder; the definitions use the repo root.
if __name__ in ('__main__', '__golf__'):
    import os as _os
    import sys as _sys
    from pathlib import Path as _Path
    _root = _Path(__file__).resolve().parents[2]
    _sys.path.insert(0, str(_root))
    _os.chdir(_root)
# Protected imports also keep Golf’s preflight scanner from resolving cnc relative to this folder.
try:
    if __name__ not in ('__main__', '__golf__'):
        from cnc.parts import detail as D
        from cnc.parts.rope import rope_path, rope_part
        from cnc.parts import electrical as EL
        from cnc.params import M_KG, M_SPINDLE_KG
        from cnc.geometry.bed import CHAIN_SPECS
        from cnc.geometry.pose import REF
        from cnc.parts.floor import floor_items
        from cnc.design import namespace

        from cnc.parts.progress import prepare, publish, building, DEFERRED

        # Publish ready parts during construction; finish bodies with later drilling last.
        D.JOINTS.clear(); D.WELDS.clear()
        items = []
        _deferred = []
except ModuleNotFoundError:
    raise


def _add(label, build):
    with building(label):
        batch = build()
    prepare(batch)
    items.extend(batch)
    publish(label, [item for item in batch if item['name'] not in DEFERRED])
    _deferred.append((label, [item for item in batch if item['name'] in DEFERRED]))


if __name__ not in ('__main__', '__golf__'):
    _add("Bed", lambda: D.bed_assembly(namespace()))
    _add("Tool rack", lambda: D.atc_assembly(namespace()))
    _add("Gantry", lambda: D.gantry_assembly(namespace(), REF[0]))
    _add("Head", lambda: D.head_assembly(namespace(), *REF))
    _add("Cable chains", lambda: D.chains(namespace(), REF))
    _add("Counterweight", lambda: D.counterweight_assembly(namespace(), REF[0], REF[1]))
    _add("Floor frame", lambda: floor_items)
    _add("Cabinet", lambda: EL.cabinet(namespace()))
    _add("Front E-stop", lambda: EL.front_estop(namespace()))
    _add("Pop-up pins", lambda: EL.popup_pins(namespace()))
    _add("Cable ducts", lambda: EL.ducts(namespace()))
    _add("World ducts", lambda: EL.world_ducts(namespace()))
    _add("Machine wiring", lambda: EL.machine_side(namespace(), items))
    ROPE_PTS = rope_path(namespace(), REF[0], REF[1])
    _add("Counterweight rope", lambda: [D.item("gantry_frame.rope", rope_part(ROPE_PTS), "steel", "bought",
                        "5 mm 7x19 galvanised wire rope: swaged stop at the carriage anchor, swaged eye over the dead-end bolt", "x")])
    # All later drilling (including sensor mounts) is now complete.
    for _label, _batch in _deferred:
        publish(_label, _batch)
    print("detailed items", len(items))
    # ---- masses from the detail
    DENS_ALL = dict(D.DENS, rubber=1.2, nylon=1.1, carbide=14.5, electrical=0.9, plastic=1.3)
    CHAIN_KGM = {"x": 0.9, "y": 0.7, "z": 0.7}


def item_kg(it):
    if it["name"] == "spindle.body":
        return M_SPINDLE_KG
    if it["name"] in CHAIN_SPECS:
        return CHAIN_KGM[it["name"].split(".")[-1][0]] * CHAIN_SPECS[it["name"]]["L"] / 1000
    return it["part"].volume() * DENS_ALL[it["mat"]] * 1e-6


if __name__ not in ('__main__', '__golf__'):
    for _it in items:
        _it["kg"] = item_kg(_it)
    kg_group = {}
    for _it in items:
        kg_group[_it["group"]] = kg_group.get(_it["group"], 0.0) + _it["kg"]
    kg_spindle = sum(it["kg"] for it in items if it["name"].startswith(("spindle.", "tool")))
    kg_z = kg_group["xyz"] - kg_spindle
    kg_y = kg_group["xy"] + M_KG                                  # with the Z motor
    kg_gantry = kg_group["x"] + 3 * M_KG                          # with the X and Y motors
    print(f"detail masses: Y carriage {kg_y:.1f}, Z axis {kg_z:.1f}, spindle {kg_spindle:.1f}, gantry {kg_gantry:.1f}, cw {kg_group['cw']:.1f}")

def main():
    """Build and show this file's geometry: golf run cnc/parts/items.py."""
    import importlib
    def emit(part, name, **kwargs):
        show(part, name, **kwargs)
    importlib.import_module('cnc.part_run').run(globals(), emit)


if __name__ in ('__main__', '__golf__'):
    main()
