import json

from tools.audit_bookdata_directory import audit_directory


def _book():
    return {
        'title': 'Synthetic',
        'chapters': [{
            'title': 'Chapter',
            'pages': [{
                'id': 'p1', 'template': 'concept', 'title': 'Page',
                'blocks': [{'type': 'paragraph', 'text': 'Preserved'}],
            }],
        }],
    }


def test_audits_nested_bookdata_and_reports_exact_blocker(tmp_path):
    root = tmp_path / 'books'
    root.mkdir()
    nested = root / 'nested'
    nested.mkdir()
    (nested / 'good_BookData.json').write_text(json.dumps(_book()), encoding='utf-8')
    invalid = _book()
    invalid['unsafe_code'] = 'alert(1)'
    (root / 'bad_BookData.json').write_text(json.dumps(invalid), encoding='utf-8')

    report = audit_directory(root)

    assert report['total'] == 2
    assert report['importable'] == 1
    assert report['passed'] is False
    assert report['blocked'] == [{
        'file': 'bad_BookData.json',
        'error': 'book: unsupported fields: unsafe_code',
    }]
