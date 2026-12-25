from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from scripts import build_web


class WebPackageTest(unittest.TestCase):
    def test_static_and_gateway_outputs(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            for app, name in [(root, "student"), (root / "s11_teacher", "teacher")]:
                web = app / "build/web"
                (web / "canvaskit").mkdir(parents=True)
                (web / "index.html").write_text(name)
                (web / "canvaskit/runtime.wasm").write_bytes(b"runtime")
                (web / "canvaskit/runtime.js.symbols").touch()
            config = Path("deploy/cloudflare")
            (root / "web").mkdir()
            shutil.copyfile(build_web.ROOT / "web/ai-reward.js", root / "web/ai-reward.js")
            shutil.copytree(build_web.ROOT / "lab", root / "lab")
            shutil.copytree(build_web.ROOT / config, root / config)
            site = root / "build/pages"
            with patch.object(build_web, "ROOT", root):
                for gateway in (True, False):
                    build_web.package_site(gateway=gateway)
                    self.assertEqual((site / "_worker.js").exists(), gateway)
                    self.assertFalse((site / "display.js").exists())
                    self.assertEqual((site / "_routes.json").exists(), gateway)
                    self.assertEqual((site / "parent/index.html").exists(), gateway)
                    self.assertEqual((site / "lab/index.html").exists(), gateway)
                    self.assertFalse((site / "vercel.json").exists())
                    self.assertEqual((site / "index.html").read_text(), "student")
                    self.assertEqual((site / "teacher/index.html").read_text(), "teacher")
                    self.assertEqual(list(site.rglob("runtime.wasm")), [site / "canvaskit/runtime.wasm"])
                    self.assertFalse(list(site.rglob("*.symbols")))
                    self.assertIn("/teacher/canvaskit/* /canvaskit/:splat 200",
                                  (site / "_redirects").read_text())

    def test_unreviewed_tags_are_not_distributed(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'worker.mjs').write_text('const units=/*DISPLAY_UNITS*/{};')
            (root / 'display.json').write_text(
                '{"teacher/320x50":{"tag":"excluded","iframePermission":true,'
                '"educationAllowlist":true,"nonPersonalized":true,"minorSafe":"true",'
                '"noBehavioralTracking":true}}')
            build_web.package_display(root, root)
            self.assertNotIn('excluded', (root / '_worker.js').read_text())
            self.assertFalse((root / 'display.js').exists())

    def test_student_script_pair_is_versioned_together(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            bootstrap = root / "flutter_bootstrap.js"
            bootstrap.write_text('{"mainJsPath":"main.dart.js"}')
            entries = []
            for content in ("first", "second"):
                (root / "main.dart.js").write_text(content)
                index = root / "index.html"
                index.write_text('<script src="flutter_bootstrap.js"></script>')
                build_web.pin_student_scripts(root)
                entry = root / index.read_text().split('"')[1]
                entries.append(entry)
                bundle = root / entry.read_text().split('"')[3]
                self.assertEqual(bundle.read_text(), content)
            self.assertNotEqual(*entries)
            self.assertIn('main.dart.js', bootstrap.read_text())
