"""Fast checks that CAD execution stays independent of qualification/reporting."""
import ast
from pathlib import Path
import unittest
from unittest.mock import patch

from cnc.design import GEOMETRY_STAGES, VALIDATION_STAGES, OUTPUT_STAGES, STAGES


class RouterEntrypointTests(unittest.TestCase):
    def test_geometry_entrypoint_does_not_import_checks_or_outputs(self):
        tree = ast.parse(Path('router.py').read_text())
        imported = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imported.extend(alias.name for alias in node.names)
            elif isinstance(node, ast.ImportFrom):
                imported.append(node.module)
        self.assertTrue(set(GEOMETRY_STAGES).issubset(imported))
        self.assertFalse(set(VALIDATION_STAGES + OUTPUT_STAGES) & set(imported))
        self.assertNotIn('se', imported)
        self.assertEqual(STAGES, GEOMETRY_STAGES + VALIDATION_STAGES + OUTPUT_STAGES)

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
