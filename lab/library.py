"""Emit insert-only D1 catalog entries from the same reviewed pack used by Flutter."""
import hashlib
import json
import sys
from pathlib import Path

from seed import encode, insert


def entries(pack):
    courses = {course['id']: course for course in pack['courses']}
    for book in pack['books']:
        unit = book['id']
        course = courses[unit]
        assert course['subject'] == book['subject'] and len(book['items']) == 6
        for kind in ['textbook', 'problem_book']:
            data = dict(title=book['topic'], subject=book['subject'], course_id=unit)
            if kind == 'textbook':
                data['chapters'] = [
                    dict(title=title, url=f'/lab/?unit={unit}&view={view}&reader=1')
                    for title, view in [('개념 탐구', 'explore'), ('선수 진단', 'diagnosis')]
                ]
            else:
                data['items'] = book['items']
            payload = encode(data)
            yield dict(content_id=f'{kind}:{unit}', kind=kind, title=data['title'],
                       source_hash=hashlib.sha256(payload.encode()).hexdigest(),
                       payload=payload, state='published')


if __name__ == '__main__':
    for row in entries(json.loads(Path(sys.argv[1]).read_text())):
        print(insert('d1_catalog_content', row))
