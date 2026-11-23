"""LearningMate 로컬 검토용 V2 후보 인덱스를 생성한다."""
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'Math-textbook'
OUTPUT = ROOT / 'build/learningmate-v2-review-20261112.json'


def build():
    """Git에 등록된 V2 원본을 읽고 본문·태그·파일 해시를 보존한다."""
    command = ['git', '-c', 'safe.directory=' + SOURCE.as_posix(), '-C', str(SOURCE),
               'ls-files', '-z', ':(glob)**/record.json']
    paths = subprocess.check_output(command).decode('utf-8').split('\0')
    selected = [path for path in paths
                if '/generated_v2/' in path or '/generated_v2_parallel/' in path]
    records, errors = [], []
    for name in selected:
        try:
            raw = (SOURCE / name).read_bytes()
            data = json.loads(raw.decode('utf-8-sig'))
            content = data.get('content') or {}
            if content.get('quest_payload'):
                records.append({
                    'source': name, 'sha256': hashlib.sha256(raw).hexdigest(),
                    'spec_id': data.get('spec_id'), 'tags': content.get('tags') or [],
                    'review_status': content.get('review_status'),
                    'payload': content['quest_payload'],
                })
        except (OSError, ValueError, TypeError) as error:
            errors.append({'source': name, 'error': str(error)})
    return {'records': records, 'errors': errors, 'tracked_files': len(selected)}


if __name__ == '__main__':
    result = build()
    with OUTPUT.open('x', encoding='utf-8') as stream:
        json.dump(result, stream, ensure_ascii=False)
    print('tracked:', result['tracked_files'],
          'records:', len(result['records']), 'errors:', len(result['errors']))
