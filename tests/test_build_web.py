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
            shutil.copytree(build_web.ROOT / "lab", root / "lab")
            shutil.copytree(build_web.ROOT / config, root / config)
            site = root / "build/pages"
            with patch.object(build_web, "ROOT", root):
                for gateway in (True, False):
                    build_web.package_site(gateway=gateway)
                    self.assertEqual((site / "_worker.js").exists(), gateway)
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
