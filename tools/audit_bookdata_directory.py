"""Check every BookData JSON in a directory against the private import contract."""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from api.textbook_import import parse_import


def audit_directory(root: Path) -> dict[str, Any]:
    paths = sorted(root.rglob('*BookData*.json'))
    valid: list[str] = []
    blocked: list[dict[str, str]] = []
    for path in paths:
        relative = path.relative_to(root).as_posix()
        try:
            source = path.read_bytes().decode('utf-8-sig')
            digest = hashlib.sha256(source.replace('\r\n', '\n').encode('utf-8')).hexdigest()
            parse_import(source, digest)
        except (OSError, UnicodeError, ValueError, TypeError, RecursionError) as error:
            blocked.append({'file': relative, 'error': str(error)[:300]})
        else:
            valid.append(relative)
    return {'root': str(root), 'total': len(paths), 'importable': len(valid),
            'blocked': blocked, 'passed': len(valid) == len(paths)}


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 1:
        print('Usage: python tools/audit_bookdata_directory.py <directory>', file=sys.stderr)
        return 2
    root = Path(args[0]).resolve()
    if not root.is_dir():
        print(f'Not a directory: {root}', file=sys.stderr)
        return 2
    report = audit_directory(root)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report['passed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
