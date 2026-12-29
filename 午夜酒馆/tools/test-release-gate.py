"""Check release decisions with disposable archives, no network or Chrome."""
import contextlib
import importlib.util
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

spec = importlib.util.spec_from_file_location('gate', Path(__file__).with_name('release-gate.py'))
gate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gate)


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve()
        self.out = root/'report'
        self.args = root/'online.zip', root/'candidate.zip', self.out
        for i, f in enumerate(self.args[:2]):
            with ZipFile(f, 'w') as z:
                z.writestr('dist/index.html', str(i))
                z.writestr('dist/shared.png', 'same')
                z.writestr('dist/new.js' if i else 'dist/old.js', 'x')
        def fake_run(old, new, out, quick):
            (out/'fixed.log').write_text('fixed')
        with patch.object(gate, 'run_tests', fake_run), contextlib.redirect_stdout(io.StringIO()):
            gate.run(*self.args, quick=False)
        self.review = gate.read(self.out/'review.json')
        self.cases = self.review['cases']
        for i, c in enumerate(self.cases):
            proof = f'evidence/{i}.txt'
            (self.out/proof).write_text(f'test {i}')
            c.update(name=c['name'] or str(i),scenario='test',metrics='123',optimization='test',
                     evidence=proof,passed=True)

    def verify(self):
        gate.write(self.out/'review.json', self.review)
        with contextlib.redirect_stdout(io.StringIO()):
            gate.verify(*self.args)

    def test_missing_change(self):
        self.assertEqual([c['files'] for c in self.cases[-3:]],
                         [['dist/new.js'],['dist/index.html'],['dist/old.js']])
        self.verify()
        self.assertTrue((self.out/'passed.json').exists())
        self.cases.pop(-3)
        with self.assertRaisesRegex(ValueError, '缺少专项'):
            self.verify()
        self.assertFalse((self.out/'passed.json').exists())

    def test_evidence(self):
        self.cases[-1]['evidence'] = self.cases[-2]['evidence']
        with self.assertRaisesRegex(ValueError, '独立'):
            self.verify()
        self.cases[-1]['evidence'] = 'fixed.log'
        with self.assertRaisesRegex(ValueError, '独立'):
            self.verify()
        self.cases[-1]['evidence'] = 'evidence/missing'
        with self.assertRaisesRegex(ValueError, '缺少实测'):
            self.verify()

    def test_unreviewed(self):
        self.cases[0]['passed'] = False
        with self.assertRaisesRegex(ValueError, '尚未验证'):
            self.verify()

    def test_changed_archive(self):
        self.args[1].write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, '版本变化'):
            self.verify()

    def test_changed_log(self):
        (self.out/'fixed.log').write_text('different')
        with self.assertRaisesRegex(ValueError, '记录变化'):
            self.verify()

    def test_smoke(self):
        tests = gate.read(self.out/'tests.json')
        gate.write(self.out/'tests.json', dict(tests,quick=True))
        with self.assertRaisesRegex(ValueError, '演练'):
            self.verify()

    def test_missing_automation(self):
        incomplete = self.out.parent/'incomplete'
        with patch.object(gate,'run_tests',side_effect=TimeoutError), contextlib.redirect_stdout(io.StringIO()):
            with self.assertRaises(TimeoutError):
                gate.run(*self.args[:2], incomplete, quick=False)
        self.assertTrue((incomplete/'review.json').exists())
        self.assertFalse((incomplete/'tests.json').exists())
        with self.assertRaises(FileNotFoundError):
            gate.verify(*self.args[:2], incomplete)

    def test_partial_samples(self):
        def short_startup(name, args, out, **options):
            if name=='perf-startup':
                (out/'perf-startup.log').write_text('{"version":"before","ms":100}\n')
        with patch.object(gate,'check',short_startup), self.assertRaisesRegex(ValueError,'启动样本缺失'):
            gate.run_tests(None,None,self.out,False)

    def test_unexpected_paths(self):
        archive = self.args[0]
        with ZipFile(archive,'w') as z:
            z.writestr('dist/../other','out of scope')
        with self.assertRaisesRegex(ValueError, '异常路径'):
            gate.unpack(archive,self.out)


if __name__=='__main__':
    unittest.main()
