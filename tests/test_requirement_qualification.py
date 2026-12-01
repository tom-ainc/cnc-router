"""Qualification limits, scenario isolation and fail-closed result handling."""
import copy
import unittest
from cnc.sim import planner, qualification, params


class Qualification(unittest.TestCase):
    def setUp(self):
        self.P = params.load()
        base = dict(golf={'complete': True, 'trips': {}}, util={'X': .5, 'Y': .5, 'Z': .5},
                    rope_max=100, driver_peak={k: 100 for k in ('X1','X2','Y','Z')},
                    mains_10s=10, mains_cut_mean=10, shaft_capacity=1000, full_feed_s=30)
        self.R = {k: copy.deepcopy(base) for k in planner.jobs(self.P)}

    def test_original_limits_not_weaker_dynamic_limits(self):
        self.R['rapids']['util']['Y'] = .75  # R70 permits this; R18 must fail.
        self.R['rapids']['driver_peak']['X1'] = 360
        self.R['rapids']['mains_10s'] = 12.5  # R73 permits this; R25 must fail.
        cases = qualification.cases(self.P, self.R)
        self.assertTrue(any(c['id']=='R18' and c['value']<1.5 for c in cases))
        self.assertTrue(any(c['id']=='R33' and c['value']>c['limit'] for c in cases))
        self.assertTrue(any(c['id']=='R25' and c['value']>c['limit'] for c in cases))

    def test_future_supply_is_not_current_circuit_evidence(self):
        self.R['three_phase']['mains_10s'] = 100
        self.R['three_phase']['driver_peak']['X1'] = 1000
        cases = qualification.cases(self.P, self.R)
        self.assertFalse(any(c['job']=='three_phase' and c['id'] in ('R25','R26','R33') for c in cases))
        self.assertTrue(any(c['job']=='three_phase' and c['id']=='R18' for c in cases))

    def test_missing_partial_empty_or_tripped_run_cannot_pass(self):
        self.R['full_slot']['full_feed_s'] = 0
        self.assertIsNone(next(c['value'] for c in qualification.cases(self.P,self.R) if c['id']=='R26'))
        self.R['rapids']['golf']['trips'] = {'Y': {'why':'tracking error'}}
        self.assertTrue(any(c['value'] is None for c in qualification.cases(self.P,self.R) if c['id']=='R18'))
        self.R['rapids']['golf']['complete'] = False
        with self.assertRaises(ValueError): qualification.cases(self.P,self.R)
        del self.R['rapids']
        with self.assertRaises(ValueError): qualification.cases(self.P,self.R)

    def test_nonfinite_measurements_are_rejected(self):
        self.R['rapids']['driver_peak']['Y'] = float('nan')
        with self.assertRaises(ValueError): qualification.cases(self.P,self.R)

    def test_cut_cases_and_configuration_are_explicit(self):
        original = copy.deepcopy(self.P)
        for key, depth, feed, diameter in [('full_slot',18,6,12),('three_phase',25,10,25)]:
            Q = planner.job_params(self.P,key)
            job = planner.jobs(Q)[key]
            cuts = [s for s in job['prog'] if 'doc' in s.get('cut',{})]
            self.assertEqual(len(cuts),4)
            self.assertTrue(all(s['cut']['doc']==depth and s['cut']['woc']==diameter and s['f']==feed for s in cuts))
            self.assertEqual(Q['cut']['r']*2000,diameter)
        self.assertEqual(self.P,original)




class EvidenceIntegrity(unittest.TestCase):
    def test_sensitivity_uses_each_jobs_baseline(self):
        from tools._golf import require_simulation
        require_simulation()
        from cnc.sim import sensitivity, params
        P = params.load()
        for key, baseline in [('profile', P['cut']['k_feed']), ('three_phase', 1.0)]:
            Q = planner.job_params(P, key)
            for i, factor in [(28, .5), (29, 2)]:
                _, _, varied, live = sensitivity.varied(Q, i)
                self.assertEqual(live['cut.k_feed'], baseline * factor)
                self.assertEqual(planner.job_params(varied, key)['cut']['k_feed'], baseline * factor)


    def test_formula_evidence_is_not_labelled_as_dynamics(self):
        import se
        from systems import Model
        from unittest.mock import patch
        model = Model('verification methods')
        evidence = {'tool': 'formula', 'leaves_out': 'dynamics'}
        with patch.object(se, '_model', model):
            se.require('R1', 'Limit', 1, '<=', 2, evidence=evidence, case='formula')
            self.assertEqual(model.requirements['R1'].method, 'calculate')
            se.require('R1', 'Limit', 1, '<=', 2, evidence=evidence, case='native job', method='simulate')
            self.assertEqual(model.requirements['R1'].method, 'simulate')
            self.assertEqual(len(model.results['R1']), 2)
            se.require('R2', 'Clearance', 0, '<=', 0, evidence=evidence, method='geometry')
            self.assertEqual(model.requirements['R2'].method, 'geometry')

    def test_mismatched_or_missing_recorded_evidence_is_rejected(self):
        from tools._golf import require_simulation
        require_simulation()
        from cnc.sim.recording import assert_same_result
        assert_same_result({'v': 1, 'empty': None}, {'v': 1 + 1e-10, 'empty': None})
        for expected, actual in [({'v':1}, {'v':1.01}), ({}, {'v':1}), ({'v':1}, {'v':None}), ({'v':1}, {'v':float('nan')})]:
            with self.assertRaises(ValueError): assert_same_result(expected,actual)

    def test_incomplete_solver_job_is_not_qualification_evidence(self):
        from tools._golf import require_simulation
        require_simulation()
        from cnc.sim import run
        from unittest.mock import Mock, patch
        model = Mock(T=1, dt=.1)
        model.compile.return_value.run.return_value.advance.return_value = {'complete': False}
        with patch.object(run.machine, 'job_model', return_value=model):
            with self.assertRaisesRegex(RuntimeError, 'incomplete'):
                run.run_job({}, 'rapids')
        model.measures.result.assert_not_called()


if __name__ == '__main__': unittest.main()
