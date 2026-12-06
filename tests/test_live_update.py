import json
from pathlib import Path
import tempfile
import unittest

from golf_py import Group, Sketch, export_transfer
from cnc.live_update import assembly_version, owner, update_components


class LiveUpdateTests(unittest.TestCase):
    def test_replacement_preserves_other_parts_and_their_history(self):
        for dynamic in (False, True):
            with self.subTest(dynamic=dynamic):
                with tempfile.TemporaryDirectory() as directory:
                    root = Path(directory)
                    folder = root / 'golf_out/v0001_router'
                    folder.mkdir(parents=True)
                    preview = root / 'golf_out/live-assets/router-preview'
                    preview.mkdir(parents=True)
                    (preview.parent / 'router-preview-client.js').touch()
                    project = dict(current=1, next=3, versions=[dict(number=1, folder=folder.name, status='ok', script='router.py')])
                    (root / 'golf_project.json').write_text(json.dumps(project))
                    base = Sketch.rectangle(10, 10).extrude(2)
                    base.set_name('bed.base')
                    old = Sketch.circle(2).extrude(20)
                    old.set_name('gantry.rope')
                    (folder / 'model.golf-transfer').write_bytes(export_transfer(Group('Router').with_part(base).with_part(base.fork()).with_part(old)))
                    parts = [dict(name='bed.base', colour=[.1,.2,.3], group='bed'), dict(name='gantry.rope', colour=[.6,.6,.6], group='gantry')]
                    (folder / 'meta.json').write_text(json.dumps(dict(reply=dict(ok=dict(parts=parts)))))
                    old_feature = dict(id=1, operation='Sketch.extrude', parents=[], status='complete', geometry=None)
                    (preview / 'history-v1.json').write_text(json.dumps(dict(features=[old_feature], parts=[dict(name='bed.base',assembly='bed',feature=1)])))
                    shown = {}
                    def show(part, name, **kwargs):
                        shown[name] = (part, kwargs)
                    scope = dict(show=show)
                    with update_components(scope, None if dynamic else {'gantry.rope'}, root=root):
                        scope['show'](Sketch.circle(3).extrude(20), 'gantry.rope', group='gantry')
                    self.assertIs(scope['show'], show)
                    self.assertEqual(set(shown), {'bed.base', 'bed.base_2', 'gantry.rope'})
                    self.assertAlmostEqual(shown['bed.base'][0].volume(), base.volume())
                    self.assertEqual(shown['bed.base'][1], dict(colour=[.1,.2,.3], group='bed'))
                    self.assertGreater(shown['gantry.rope'][0].volume(), old.volume())
                    history = json.loads((preview / 'history-v2.json').read_text())
                    self.assertEqual(history['features'][0], old_feature)
                    heads = {p['name']: p['feature'] for p in history['parts']}
                    self.assertEqual(heads['bed.base'], 1)
                    self.assertGreater(heads['gantry.rope'], 1)
                    self.assertEqual(json.loads((preview / 'state.js').read_text())['parts'], 3)
                    # Prefer a successful update; ignore a later standalone or failed run.
                    project['versions'] += [dict(number=2, folder='v0002_rope', status='ok', script='rope.py'),
                                            dict(number=3, folder='v0003_rack', status='ok', script='detail.py'),
                                            dict(number=4, folder='v0004_router_failed', status='failed', script='router.py')]
                    (root / 'golf_project.json').write_text(json.dumps(project))
                    self.assertEqual(assembly_version(root)['number'], 2)

    def test_complete_assembly_without_prior_router_becomes_update_base(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            preview = root / 'golf_out/live-assets/router-preview'
            preview.mkdir(parents=True)
            (preview.parent / 'router-preview-client.js').touch()
            project = dict(current=0, next=2, versions=[])
            (root / 'golf_project.json').write_text(json.dumps(project))
            scope = dict(show=lambda *args, **kwargs: None)
            with update_components(scope, root=root, complete_assembly=True):
                scope['show'](Sketch.rectangle(10, 10).extrude(2), 'bed.base')
            project['versions'].append(dict(number=1, folder='v0001_items', status='ok', script='cnc/parts/items.py'))
            (root / 'golf_project.json').write_text(json.dumps(project))
            self.assertEqual(assembly_version(root)['number'], 1)
            state = json.loads((preview / 'state.js').read_text())
            self.assertEqual(state['components'], ['bed.base'])
            self.assertTrue(state['assembly_update'])

    def test_split_bodies_match_exact_names_first(self):
        names = {'rope', 'link', 'link_2'}
        self.assertEqual(owner('rope_27', names), 'rope')
        self.assertEqual(owner('link_2', names), 'link_2')
        self.assertEqual(owner('rope_sheave', names), 'rope_sheave')
