"""Full design qualification, separate from Golf's geometry build.

Run explicitly with: uv run python -m unittest tests.test_router_requirements
This is an expensive integration test: it builds the design and runs clearance,
dynamics, electrical, structure, and assembly checks without Live recording or
page/report generation. Failures describe design requirements, not CAD validity.
"""
import importlib
import unittest

from cnc.design import GEOMETRY_STAGES, VALIDATION_STAGES


class RouterRequirementsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from tools._golf import require_simulation
        require_simulation()
        for stage in GEOMETRY_STAGES + VALIDATION_STAGES:
            print(f"Checking router: {stage}", flush=True)
            importlib.import_module(stage)
        import se
        cls.model = se._m()

    def test_requirement_results(self):
        self.assertTrue(self.model.requirements, "No router requirements were registered")
        for ident in self.model.requirements:
            result = self.model.result(ident)
            with self.subTest(requirement=ident, case=result.get('case')):
                self.assertNotIn(result['standing'], ('fail', 'test_fail', 'not_verified'), result)


if __name__ == '__main__':
    unittest.main()
