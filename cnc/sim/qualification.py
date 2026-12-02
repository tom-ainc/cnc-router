"""Original sizing limits evaluated against dynamics; analytical cases remain cross-checks.

The future spindle configuration is used only for mechanical sizing. It cannot
qualify the installed single-phase supply. Units and limits match the original
requirements; absent measurements never count as a pass.
"""
import math

DYNAMIC_IDS = ('R17', 'R18', 'R19', 'R25', 'R26', 'R33', 'R35')
CURRENT_CUTS = ('profile', 'pocket', 'full_slot')


def current_jobs(results):
    return [k for k in results if not k.startswith('_') and k != 'three_phase']


def cases(P, results):
    required = ('rapids', 'profile', 'pocket', 'toolchange', 'pfail', 'pfail_drop', 'full_slot', 'three_phase')
    if any(k not in results for k in required):
        raise ValueError('Qualification evidence requires every current and future load case')
    out = []

    def add(rid, job, measured, op, limit, unit, note):
        if measured is not None and not math.isfinite(measured):
            raise ValueError(f'{rid}: non-finite measurement in {job}')
        out.append(dict(id=rid, job=job, value=measured, op=op, limit=limit, unit=unit, case=f'{job}: {note}'))

    for job in required:
        r = results[job]
        if not r.get('golf', {}).get('complete'):
            raise ValueError(f'{job}: incomplete or non-Golf qualification evidence')
        normal = not job.startswith('pfail')
        healthy = not r['golf'].get('trips')
        if normal:
            for A, rid in zip(('X', 'Y', 'Z'), ('R17', 'R18', 'R19')):
                util = r['util'][A]
                # Zero load satisfies the margin, but avoid infinity in JSON evidence.
                margin = 1 / max(util, 1e-12) if healthy and util is not None else None
                add(rid, job, margin, '>=', 1.5, '', f'{A} minimum available / demanded torque')
            add('R35', job, P['limits']['rope_mbl'] / max(r['rope_max'], 1e-12), '>=', 5, '', 'breaking load / peak rope tension')
        if job == 'three_phase':
            continue
        for bus in ('X1', 'X2', 'Y', 'Z'):
            add('R33', job, r['driver_peak'][bus], '<=', P['power']['psu_w'], 'W', f'{bus} peak driver demand (not averaged supply output)')
        if normal:
            add('R25', job, r['mains_10s'], '<=', .8 * P['limits']['mains'], 'A', 'maximum 10 s mains-current average')
            if job in CURRENT_CUTS:
                add('R25', job, r['mains_cut_mean'], '<=', .8 * P['limits']['mains'], 'A', 'mean mains current during cutting')
    slot = results['full_slot']
    # Require sustained full-feed cutting; an empty or stalled job cannot pass on a default zero.
    capacity = slot['shaft_capacity'] if slot['full_feed_s'] >= 10 and not slot['golf'].get('trips') else None
    need = P['cut']['u'] * 12 * 18 * (6 * 1000 / 60)
    add('R26', 'full_slot', capacity, '>=', need, 'W', 'minimum available cutting power at full feed, after spindle losses')
    return out
