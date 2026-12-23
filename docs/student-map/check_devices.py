"""Run python3 check_devices.py DIRECTORY_OR_URL [pc|tablet|landscape]."""
import argparse
import functools
import http.server
import json
import threading
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from playwright.sync_api import sync_playwright


MODES = {"pc": (1440, 960), "tablet": (820, 1180), "landscape": (1180, 820)}
EXPECTED = 386


@contextmanager
def serve(target):
    if target.startswith(("http://", "https://")):
        yield target
        return
    directory = Path(target).resolve()
    if not (directory / "index.html").is_file():
        raise FileNotFoundError(directory / "index.html")
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(directory))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def device_url(url, mode):
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if k != "device"]
    query.append(("device", mode))
    return urlunsplit(parts._replace(query=urlencode(query), fragment=""))


# Keep layout reads in Chromium. Each screen incurs one layout calculation.
# Chromium scrollWidth misses overflow to the left of the first column.
AUDIT = """
async () => {
  const errors = [], seen = new Set(), tol = 2
  await document.fonts.ready
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))
  function inspect(key, name, box, parent) {
    if (!box || !box.clientWidth) {
      errors.push({key, section:name, error:box ? 'zero width' : 'missing'})
      return
    }
    const rect = box.getBoundingClientRect()
    const left = rect.left + box.clientLeft, right = left + box.clientWidth
    const parentRect = parent && parent.getBoundingClientRect()
    const outsideLeft = (parentRect ? parentRect.left : 0) - rect.left
    const outsideRight = rect.right - (parentRect ? parentRect.right : innerWidth)
    let spillLeft = 0, spillRight = box.scrollWidth - box.clientWidth
    for (const child of box.children) {
      const r = child.getBoundingClientRect()
      if (!r.width || !r.height) continue
      spillLeft = Math.max(spillLeft, left - r.left)
      spillRight = Math.max(spillRight, r.right - right)
    }
    if (Math.max(spillLeft, spillRight, outsideLeft, outsideRight) > tol)
      errors.push({key, section:name, width:box.clientWidth, scroll:box.scrollWidth,
        left:Math.ceil(Math.max(spillLeft, outsideLeft)),
        right:Math.ceil(Math.max(spillRight, outsideRight))})
  }
  for (const screen of arr) {
    const key = screen.k
    try {
      if (seen.has(key)) throw Error('duplicate screen')
      seen.add(key)
      show(key)
      await Promise.resolve()
      if (!dialog.open || dialog.dataset.current !== key) throw Error('wrong dialog')
      const proto = dialog.querySelector('.prototype')
      const inner = proto?.querySelector('.inner')
      const body = inner?.querySelector('.live')
      inspect(key, 'dialog', dialog, null)
      inspect(key, '.prototype', proto, dialog)
      if (proto.classList.contains('workplane')) {
        inspect(key, 'canvas', proto.querySelector('.deskpad canvas'),proto)
        if(proto.classList.contains('freepaper'))continue
      }
      inspect(key, '.inner', inner, proto)
      // Disabled teacher tools render only their explanatory text.
      if (body || !screen.group.includes('비활성')) inspect(key, '.live', body, inner)
    } catch (error) {
      errors.push({key,error:String(error)})
    }
    if (seen.size % 32 === 0) await nextFrame()
  }
  await nextFrame()
  return {screens:seen.size, errors}
}
"""


def check(browser, url, mode):
    width, height = MODES[mode]
    page = browser.new_page(viewport={"width": width, "height": height}, ignore_https_errors=True)
    errors = []
    page.on("pageerror", lambda exc: errors.append({"error": str(exc), "url": page.url}))
    count = 0
    try:
        response = page.goto(device_url(url, mode), wait_until="load", timeout=45000)
        if not response or not response.ok:
            raise RuntimeError(f"HTTP {response.status if response else 'no response'}")
        result = page.evaluate(AUDIT)
        count = result["screens"]
        errors.extend(result["errors"])
        if count != EXPECTED:
            errors.append({"error": f"expected {EXPECTED} screens, found {count}"})
    except Exception as exc:
        errors.append({"error": str(exc)})
    finally:
        page.close()
    print(f"{mode} {width}x{height} screens={count} issues={len(errors)}", flush=True)
    for error in errors:
        print(mode, json.dumps(error, ensure_ascii=False), flush=True)
    return not errors


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("target")
    args.add_argument("device", nargs="?", choices=MODES)
    options = args.parse_args()
    modes = [options.device] if options.device else MODES
    with serve(options.target) as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        try:
            results = [check(browser, url, mode) for mode in modes]
        finally:
            browser.close()
    return 0 if all(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
