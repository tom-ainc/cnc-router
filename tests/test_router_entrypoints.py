"""Fast checks that CAD execution stays independent of qualification/reporting."""
import ast
from pathlib import Path
import unittest
from unittest.mock import patch

from cnc.design import GEOMETRY_STAGES, VALIDATION_STAGES, OUTPUT_STAGES, STAGES


class RouterEntrypointTests(unittest.TestCase):
    def test_geometry_entrypoint_does_not_import_checks_or_outputs(self):
        tree = ast.parse(Path('src/cnc/model.py').read_text())
        imported = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imported.extend(alias.name for alias in node.names)
            elif isinstance(node, ast.ImportFrom):
                imported.append(node.module)
        self.assertFalse(set(VALIDATION_STAGES + OUTPUT_STAGES) & set(imported))
        self.assertNotIn('se', imported)
        self.assertEqual(STAGES, GEOMETRY_STAGES + VALIDATION_STAGES + OUTPUT_STAGES)
        # The deepest stage the build entries load is the last geometry stage.
        self.assertEqual(GEOMETRY_STAGES[-1], 'cnc.parts.items')

    def test_every_build_entry_is_configured(self):
        import tomllib
        from cnc import model
        config = tomllib.loads(Path('pyproject.toml').read_text())['tool']['golf']
        self.assertEqual(config['schema'], 2)
        self.assertEqual(config['default'], 'router')
        for name, spec in config['models'].items():
            module, _, function = spec['entry'].partition(':')
            self.assertEqual(module, 'cnc.model', name)
            self.assertTrue(callable(getattr(model, function)), name)
        # Each model's live recording uses the model's own name.
        recorded = {getattr(model, spec['entry'].partition(':')[2]).__live_entry__
                    for spec in config['models'].values()}
        self.assertEqual(recorded, set(config['models']))

    def test_every_analysis_entry_is_configured(self):
        import tomllib
        from cnc import analyses
        config = tomllib.loads(Path('pyproject.toml').read_text())['tool']['golf']
        self.assertEqual(set(config['analyses']), {'requirements', 'clearances', 'simulation', 'sensitivity'})
        for name, spec in config['analyses'].items():
            module, _, function = spec['entry'].partition(':')
            self.assertEqual(module, 'cnc.analyses', name)
            self.assertTrue(callable(getattr(analyses, function)), name)
            # The checks run in-process from source; none binds a saved model.
            self.assertNotIn('inputs', spec, name)
        # The analyses that run the simulation declare the parameter file it reads.
        for name in ('requirements', 'simulation', 'sensitivity'):
            self.assertIn('sim_params.json', config['analyses'][name].get('files', []), name)

    def test_requirement_failures_are_not_silently_reported_as_success(self):
        from tests.test_router_requirements import RouterRequirementsTests as _Requirements
        class Model:
            requirements = {'R1': object()}
            def result(self, ident):
                return dict(standing='fail', requirement=ident, case='example')
        with patch.object(_Requirements, 'model', Model(), create=True):
            case = _Requirements('test_requirement_results')
            result = unittest.TestResult()
            case.run(result)
        self.assertEqual(len(result.failures), 1)
