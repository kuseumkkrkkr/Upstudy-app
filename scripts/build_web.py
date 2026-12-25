"""Build both AIFlow apps for Cloudflare Pages, with an optional API gateway."""

import argparse
import hashlib
import json
import re
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


def endpoint(value):
    url = urlsplit(value)
    if (url.scheme != "https" or not url.hostname or url.username is not None
            or url.query or url.fragment):
        raise argparse.ArgumentTypeError("Expected an HTTPS base URL without credentials or query")
    return value.rstrip("/")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api", type=endpoint, help="Use a direct API URL for a static-only build")
    parser.add_argument("--ocr", type=endpoint)
    parser.add_argument("--define", action="append", default=[], metavar="KEY=VALUE")
    args = parser.parse_args()
    flutter = shutil.which("flutter")
    if not flutter:
        parser.error("Flutter SDK is required on PATH")
    for item in args.define:
        key, sep, _ = item.partition("=")
        if not sep or not key or key in {"API_BASE_URL", "OCR_QUEUE_BASE_URL", "AIFLOW_DUAL_WEB"}:
            parser.error("Use --define KEY=VALUE for additional public client settings only")

    common = [
        flutter, "build", "web", "--release", "--no-wasm-dry-run",
        f"--dart-define=API_BASE_URL={args.api or '/backend'}",
        "--dart-define=AIFLOW_DUAL_WEB=true",
        *(f"--dart-define={item}" for item in args.define),
    ]
    student_flags = [f"--dart-define=OCR_QUEUE_BASE_URL={args.ocr}"] if args.ocr else []
    subprocess.run(common + student_flags, cwd=ROOT, check=True)
    subprocess.run(common + ["--base-href=/teacher/"], cwd=ROOT / "s11_teacher", check=True)
    package_site(gateway=not args.api)


def pin_student_scripts(output, role="student"):
    """Keep canonical assets for open tabs, pin new loads to one release."""
    index = output / "index.html"
    bootstrap = output / "flutter_bootstrap.js"
    main = output / "main.dart.js"
    if not bootstrap.exists() or not main.exists():
        return
    html = index.read_text()
    script = bootstrap.read_text()
    if 'src="flutter_bootstrap.js"' not in html or '"main.dart.js"' not in script:
        raise ValueError("Check Flutter bootstrap layout before publishing")
    version = hashlib.sha256(main.read_bytes()).hexdigest()[:16]
    bundle = f"{role}-{version}.js"
    shutil.copyfile(main, output / bundle)
    script = script.replace('"main.dart.js"', f'"{bundle}"')
    entry = "start-" + hashlib.sha256(script.encode()).hexdigest()[:16] + ".js"
    (output / entry).write_text(script)
    index.write_text(html.replace('src="flutter_bootstrap.js"', f'src="{entry}"'))


def package_display(config, output):
    units = json.loads((config / "display.json").read_text())
    worker = (config / "worker.mjs").read_text()
    if not isinstance(units, dict) or any(
        not re.fullmatch(r"(student|teacher|parent)/(320x50|728x90)", key)
        for key in units
    ):
        raise ValueError("Invalid display placement")
    # Keep unreviewed placement IDs and tags out of both bundles.
    checks = ("iframePermission", "nonPersonalized", "educationAllowlist",
              "minorSafe", "noBehavioralTracking")
    units = {key: value for key, value in units.items()
             if isinstance(value, dict) and all(value.get(k) is True for k in checks)}
    (output / "_worker.js").write_text(worker.replace("/*DISPLAY_UNITS*/{}", json.dumps(units)))
    if not units:
        return
    script = (config / "display.js").read_text().replace("/*DISPLAY_SIZES*/[]", json.dumps(list(units)))
    (output / "display.js").write_text(script)
    for role, folder in (("student", "lab"), ("teacher", "teacher"), ("parent", "parent")):
        if not any(key.startswith(role + "/") for key in units):
            continue
        index = output / folder / "index.html"
        html = index.read_text()
        if role == "parent":
            html = html.replace("connect-src 'self';", "connect-src 'self'; frame-src 'self';")
        if "<title>" not in html:
            raise ValueError(f"Missing {role} display insertion point")
        index.write_text(html.replace("<title>", '<script src="/display.js"></script><title>', 1))


def package_site(*, gateway):
    site = ROOT / "build/pages"
    config = ROOT / "deploy/cloudflare"
    with TemporaryDirectory(dir=site.parent) as temp:
        output = Path(temp) / "site"
        for source, target in [(ROOT, output), (ROOT / "s11_teacher", output / "teacher")]:
            exclude = ["*.js.symbols", ".last_build_id", ".vercel", "vercel.json"]
            if target != output:
                exclude.append("canvaskit")
            shutil.copytree(source / "build/web", target, ignore=shutil.ignore_patterns(*exclude))
        pin_student_scripts(output)
        pin_student_scripts(output / "teacher", "teacher")
        for file in ("_redirects", "_headers"):
            shutil.copyfile(config / file, output / file)
        if gateway:
            shutil.copytree(config / "parent", output / "parent")
            subprocess.run(["node", str(ROOT / "lab/pack.mjs"), str(output / "lab")], check=True)
            package_display(config, output)
            shutil.copyfile(config / "_routes.json", output / "_routes.json")
        for file in output.rglob("*"):
            if file.is_file() and file.stat().st_size > 25 * 1024 * 1024:
                raise ValueError(f"Pages asset exceeds 25 MiB: {file.name}")
        if site.exists():
            site.rename(Path(temp) / "previous")
        output.rename(site)
    print(f"Ready: {site}  (student /, teacher /teacher/)")


if __name__ == "__main__":
    main()
