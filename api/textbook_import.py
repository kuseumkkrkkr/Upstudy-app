"""Strict, non-executable BookData import. Unknown structures fail rather than vanish."""
from __future__ import annotations

import ast
import copy
import hashlib
import json
import math
import re
from api.book_activity import validate_activity

MAX_SOURCE_BYTES = 512 * 1024
TEMPLATES = set('opening concept principle experiment example solution practice summary'.split())
BLOCKS = set('lead paragraph standard definition theorem formula symbols derivation visual graph question thinking solutionStep verification hint answer misconception summary checklist example'.split())
FUNCTIONS = set('abs max min sqrt pow exp ln log sin cos tan ceil floor round'.split())
RESERVED = FUNCTIONS | {'x', 'pi', 'e', 'constructor', 'prototype', 'window', 'parent', 'document', 'globalThis', 'this'}


def object_fields(value, fields, path):
    if not isinstance(value, dict):
        raise ValueError(f'{path}: object required')
    unknown = set(value) - set(fields.split())
    if unknown:
        raise ValueError(f'{path}: unsupported fields: {", ".join(sorted(unknown))}')


def text(value, path, limit=4000):
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError(f'{path}: text exceeds {limit} characters or is invalid')


def sequence(value, path, limit=100):
    if not isinstance(value, list) or len(value) > limit:
        raise ValueError(f'{path}: list exceeds {limit} entries or is invalid')
    return value


def strings(value, path, limit=100, length=4000):
    for entry in sequence(value, path, limit):
        text(entry, path, length)


def source_html_reference(value, path):
    text(value, path, 240)
    if not value.strip() or value in {'.', '..'} or any(char in value for char in '/\\:'):
        raise ValueError(f'{path}: filename token required')


def safe_relative_path(value, path):
    text(value, path, 240)
    normalized = value.replace('\\', '/')
    if (not normalized or normalized.startswith('/') or ':' in normalized
            or any(part in ('', '.', '..') for part in normalized.split('/'))
            or any(ord(char) < 32 for char in normalized)):
        raise ValueError(f'{path}: safe relative path required')


def number(value, path):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or abs(value) > 1e9:
        raise ValueError(f'{path}: finite number within +/-1e9 required')


def validate_expression(expression, parameters=(), variable='x'):
    """Validate arithmetic AST, never compile/eval author expressions."""
    text(expression, 'graph.expression', 1000)
    source = re.sub(r'^\s*y\s*=\s*', '', expression, flags=re.I)
    for old, new in [('×', '*'), ('÷', '/'), ('−', '-'), ('π', 'pi'), ('PI', 'pi'), ('^', '**'), ('²', '**2'), ('³', '**3')]:
        source = source.replace(old, new)
    source = re.sub(r'\bE\b', 'e', source).strip()
    try:
        tree = ast.parse(source, mode='eval')
    except (SyntaxError, RecursionError) as error:
        raise ValueError('graph.expression: invalid arithmetic') from error
    nodes = list(ast.walk(tree))
    if len(nodes) > 160:
        raise ValueError('graph.expression: expression too complex')
    for node in nodes:
        if isinstance(node, ast.Name):
            if node.id not in {variable, 'pi', 'e', *FUNCTIONS, *parameters}:
                raise ValueError('graph.expression: unknown identifier')
        elif isinstance(node, ast.Call):
            if not isinstance(node.func, ast.Name) or node.func.id not in FUNCTIONS or node.keywords or not 1 <= len(node.args) <= 8:
                raise ValueError('graph.expression: unsupported function call')
        elif isinstance(node, ast.Constant):
            number(node.value, 'graph.expression')
        elif not isinstance(node, (ast.Expression, ast.BinOp, ast.UnaryOp, ast.Add, ast.Sub, ast.Mult, ast.Div, ast.Pow, ast.UAdd, ast.USub, ast.Load)):
            raise ValueError('graph.expression: only arithmetic is supported')


def validate_graph(graph):
    object_fields(graph, 'items settings', 'graph')
    settings = graph.get('settings')
    object_fields(settings, 'showAxes showGrid lockViewport degreeMode viewport parameters', 'graph.settings')
    names = set()
    coefficient_names = set()
    observers = 0
    for parameter in sequence(settings.get('parameters', []), 'graph.parameters', 16):
        object_fields(parameter, 'id label value min max step role', 'graph.parameter')
        name = parameter.get('id')
        if not isinstance(name, str) or not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,31}', name) or name in RESERVED or name in names:
            raise ValueError('graph.parameter: invalid or duplicate identifier')
        names.add(name)
        role = parameter.get('role', 'coefficient')
        if role not in ('coefficient', 'observationX'):
            raise ValueError('graph.parameter: unsupported role')
        if role == 'observationX':
            observers += 1
            if observers > 1:
                raise ValueError('graph.parameter: only one observationX allowed')
        else:
            coefficient_names.add(name)
        text(parameter.get('label', ''), 'graph.parameter.label', 120)
        for field in ('value', 'min', 'max', 'step'):
            number(parameter.get(field), 'graph.parameter.' + field)
        if not parameter['min'] <= parameter['value'] <= parameter['max'] or parameter['min'] >= parameter['max'] or not 0 < parameter['step'] <= parameter['max'] - parameter['min']:
            raise ValueError('graph.parameter: invalid range')
    for field in ('showAxes', 'showGrid', 'lockViewport', 'degreeMode'):
        if field in settings and not isinstance(settings[field], bool):
            raise ValueError('graph.settings: booleans required')
    if 'viewport' in settings:
        viewport = settings['viewport']
        object_fields(viewport, 'left right top bottom', 'graph.viewport')
        for field in ('left', 'right', 'top', 'bottom'):
            number(viewport.get(field), 'graph.viewport.' + field)
        if viewport['left'] >= viewport['right'] or viewport['bottom'] >= viewport['top']:
            raise ValueError('graph.viewport: invalid bounds')
    for item in sequence(graph.get('items'), 'graph.items', 32):
        object_fields(item, 'id type label colorHex enabled expression sourceExpression xValues yValues xExpression yExpression tMin tMax traceParameterId parameterRange', 'graph.item')
        text(item.get('id', ''), 'graph.item.id', 120)
        text(item.get('label', ''), 'graph.item.label', 200)
        if 'sourceExpression' in item:
            text(item['sourceExpression'], 'graph.item.sourceExpression', 1000)
        if not re.fullmatch(r'#[0-9a-fA-F]{6}', item.get('colorHex', '#1B402B')):
            raise ValueError('graph.item: invalid color')
        if 'enabled' in item and not isinstance(item['enabled'], bool):
            raise ValueError('graph.item.enabled: boolean required')
        if item.get('type') != 'parametric' and any(item.get(key) is not None
                for key in ('xExpression', 'yExpression', 'tMin', 'tMax', 'traceParameterId', 'parameterRange')):
            raise ValueError('graph.item: parametric fields require parametric type')
        if item.get('type') == 'parametric':
            domain = item.get('parameterRange')
            variable = 't'
            if domain is not None:
                object_fields(domain, 'id min max step', 'graph.parameterRange')
                variable = domain.get('id')
                if not isinstance(variable, str) or not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]{0,31}', variable) or variable in RESERVED | {'y'}:
                    raise ValueError('graph.parameterRange: invalid identifier')
                for field in ('min', 'max', 'step'):
                    number(domain.get(field), 'graph.parameterRange.' + field)
                low, high = domain['min'], domain['max']
                if not 0 < domain['step'] <= high - low:
                    raise ValueError('graph.parameterRange: invalid step')
                for alias, bound in [('tMin', low), ('tMax', high)]:
                    if item.get(alias) is not None:
                        number(item[alias], 'graph.parametric.' + alias)
                        if item[alias] != bound:
                            raise ValueError('graph.parametric: conflicting range aliases')
            else:
                if 't' in names:
                    raise ValueError('graph.parametric: t is the independent variable')
                for field in ('tMin', 'tMax'):
                    number(item.get(field), 'graph.parametric.' + field)
                low, high = item['tMin'], item['tMax']
            if low >= high:
                raise ValueError('graph.parametric: invalid range')
            coefficients = coefficient_names - {variable}
            validate_expression(item.get('xExpression'), coefficients, variable=variable)
            validate_expression(item.get('yExpression'), coefficients, variable=variable)
            trace_id = item.get('traceParameterId')
            if trace_id is not None:
                if not isinstance(trace_id, str) or trace_id not in coefficient_names:
                    raise ValueError('graph.parametric: invalid trace slider')
                slider = next(p for p in settings['parameters'] if p['id'] == trace_id)
                if slider['min'] < low or slider['max'] > high:
                    raise ValueError('graph.parametric: trace slider outside domain')
        elif item.get('type') == 'function':
            validate_expression(item.get('expression'), coefficient_names)
        elif item.get('type') in ('line', 'scatter'):
            xs, ys = item.get('xValues'), item.get('yValues')
            for values in (xs, ys):
                for value in sequence(values, 'graph.coordinates', 2000):
                    number(value, 'graph.coordinate')
            if len(xs) != len(ys):
                raise ValueError('graph.coordinates: matching lengths required')
        else:
            raise ValueError('graph.item: unsupported graph type')


def validate_visual(visual):
    object_fields(visual, 'kind title caption formula items rows image_source', 'visual')
    if visual.get('kind') not in {'formula', 'steps', 'table', 'signChart', 'flow', 'image', 'callout', 'area-model'}:
        raise ValueError('visual: unsupported kind')
    for field in ('title', 'caption', 'formula', 'image_source'):
        text(visual.get(field, ''), 'visual.' + field)
    strings(visual.get('items', []), 'visual.items')
    if visual.get('kind') == 'area-model' and len(visual.get('items', [])) != 4:
        raise ValueError('visual.area-model: four labelled pieces required')
    for row in sequence(visual.get('rows', []), 'visual.rows'):
        strings(row, 'visual.row', 20, 500)
    validate_image(visual.get('image_source', ''))


def validate_image(source):
    text(source, 'image', 2000)
    if source and not (source.startswith('https://') or source.startswith('assets/')):
        raise ValueError('image: only HTTPS or bundled assets are supported')


def validate_book(book):
    object_fields(book, 'schema_version title subtitle category tags cover_color curriculum_version standard_code standard_codes candidate_standard_codes standard_coverage grade_semester_status teacher_review_status units metadata chapters', 'book')
    version = book.get('schema_version', 1)
    if type(version) is not int or version not in (1, 2):
        raise ValueError('book.schema_version: only V1 and V2 are supported')
    activity_ids = set()
    text(book.get('title'), 'book.title', 120)
    if not book['title'].strip():
        raise ValueError('book.title: required')
    for field, limit in [('subtitle', 300), ('category', 64), ('curriculum_version', 40)]:
        text(book.get(field, ''), 'book.' + field, limit)
    strings(book.get('tags', []), 'book.tags', 64, 80)
    strings(book.get('standard_codes', []), 'book.standard_codes', 64, 80)
    strings(book.get('candidate_standard_codes', []), 'book.candidate_standard_codes', 32, 80)
    for field in ('standard_code', 'standard_coverage', 'teacher_review_status'):
        if field in book:
            text(book[field], 'book.' + field, 500)
    if 'grade_semester_status' in book:
        text(book['grade_semester_status'], 'book.grade_semester_status', 120)
    if 'metadata' in book:
        metadata = book['metadata']
        metadata_text = 'candidate_code_to_content_mapping content_gap content_rights curriculum_review_status curriculum_status curriculum_source deferred_reason edition_status existing_html_interaction full_scope_review grade_semester_status integration_status interactive_compatibility_status math_review_status native_interaction_status official_code_existence publication_eligibility rights_review rights_status semester_assignment source source_basis source_bookdata source_existing_bookdata source_interaction_status source_scope source_standard source_interactive_asset standard_code_status standard_coverage standard_source status teacher_and_independent_math_review teacher_review_status'
        metadata_fields = metadata_text + ' chapter_count page_count candidate_only supplement_only external_interactive_assets source_files unlinked_source_files deferred_eqedit_codes source_page_counts source_page_count_by_file source_module_count'
        object_fields(metadata, metadata_fields, 'book.metadata')
        if 'candidate_only' in metadata and type(metadata['candidate_only']) is not bool:
            raise ValueError('book.metadata.candidate_only: boolean required')
        if 'supplement_only' in metadata and type(metadata['supplement_only']) is not bool:
            raise ValueError('book.metadata.supplement_only: boolean required')
        for field in metadata_text.split():
            if field in metadata:
                text(metadata[field], 'book.metadata.' + field, 2000)
        for field in ('chapter_count', 'page_count', 'source_module_count'):
            if field in metadata and (type(metadata[field]) is not int or not 0 <= metadata[field] <= 10000):
                raise ValueError('book.metadata.' + field + ': bounded non-negative integer required')
        for field in ('source_files', 'unlinked_source_files', 'deferred_eqedit_codes'):
            if field in metadata:
                strings(metadata[field], 'book.metadata.' + field, 128, 240)
        for field in ('source_page_counts', 'source_page_count_by_file'):
            if field in metadata:
                values = metadata[field]
                if not isinstance(values, dict) or len(values) > 128:
                    raise ValueError('book.metadata.' + field + ': bounded page-count map required')
                for filename, count in values.items():
                    safe_relative_path(filename, 'book.metadata.' + field + '.key')
                    if type(count) is not int or not 0 <= count <= 10000:
                        raise ValueError('book.metadata.' + field + ': bounded page-count map required')
        if 'external_interactive_assets' in metadata:
            assets = sequence(metadata['external_interactive_assets'], 'book.metadata.external_interactive_assets', 32)
            for asset in assets:
                if isinstance(asset, str):
                    safe_relative_path(asset, 'book.metadata.external_interactive_assets[]')
                else:
                    object_fields(asset, 'path compatibility_status', 'book.metadata.external_interactive_assets[]')
                    safe_relative_path(asset.get('path'), 'book.metadata.external_interactive_assets[].path')
                    if 'compatibility_status' in asset:
                        text(asset['compatibility_status'], 'book.metadata.external_interactive_assets[].compatibility_status', 500)
    if 'units' in book:
        for unit in sequence(book['units'], 'book.units', 80):
            object_fields(unit, 'title chapterTitles', 'book.unit')
            text(unit.get('title'), 'book.unit.title', 160)
            strings(unit.get('chapterTitles'), 'book.unit.chapterTitles', 100, 160)
    if 'cover_color' in book and book['cover_color'] is not None:
        value = book['cover_color']
        if type(value) is not int or not 0 <= value <= 4294967295:
            raise ValueError('book.cover_color: ARGB integer required')
    chapters = sequence(book.get('chapters'), 'book.chapters', 80)
    if not chapters:
        raise ValueError('book.chapters: required')
    for chapter in chapters:
        object_fields(chapter, 'title intro sections visuals pages tags standard_codes candidate_standard_codes source_html_reference candidate_alignment source_file source_title title_code unit unitTitle unit_name', 'chapter')
        text(chapter.get('title'), 'chapter.title', 160)
        strings(chapter.get('tags', []), 'chapter.tags', 64, 80)
        strings(chapter.get('standard_codes', []), 'chapter.standard_codes', 32, 80)
        strings(chapter.get('candidate_standard_codes', []), 'chapter.candidate_standard_codes', 32, 80)
        for field in ('candidate_alignment', 'source_file', 'source_title', 'title_code', 'unitTitle', 'unit_name'):
            if field in chapter:
                text(chapter[field], 'chapter.' + field, 500)
        if 'unit' in chapter and (type(chapter['unit']) not in (str, int) or len(str(chapter['unit'])) > 120):
            raise ValueError('chapter.unit: bounded text or integer required')
        if 'source_html_reference' in chapter:
            source_html_reference(chapter['source_html_reference'], 'chapter.source_html_reference')
        strings(chapter.get('intro', []), 'chapter.intro')
        for visual in sequence(chapter.get('visuals', []), 'chapter.visuals'):
            validate_visual(visual)
        for section in sequence(chapter.get('sections', []), 'chapter.sections'):
            object_fields(section, 'title paragraphs images graph visuals', 'section')
            text(section.get('title'), 'section.title', 160)
            strings(section.get('paragraphs', []), 'section.paragraphs')
            for image in sequence(section.get('images', []), 'section.images', 32):
                validate_image(image)
            if 'graph' in section:
                validate_graph(section['graph'])
            for visual in sequence(section.get('visuals', []), 'section.visuals'):
                validate_visual(visual)
        for page in sequence(chapter.get('pages', []), 'chapter.pages', 100):
            object_fields(page, 'id template title kicker blocks', 'page')
            for field in ('id', 'title', 'kicker'):
                text(page.get(field, ''), 'page.' + field, 160)
            if page.get('template') not in TEMPLATES:
                raise ValueError('page: unsupported template')
            for block in sequence(page.get('blocks'), 'page.blocks', 50):
                object_fields(block, 'type title text formula items rows visual graph activity', 'block')
                if block.get('type') == 'activity':
                    if version != 2:
                        raise ValueError('block.activity: requires schema_version 2')
                    validate_activity(block.get('activity'))
                    activity_id = block['activity']['id']
                    if activity_id in activity_ids:
                        raise ValueError('block.activity: duplicate id')
                    activity_ids.add(activity_id)
                    if set(block) - {'type', 'title', 'text', 'activity', 'formula', 'items', 'rows'} or any(block.get(field) for field in ('formula', 'items', 'rows')):
                        raise ValueError('block.activity: cannot mix other payloads')
                elif block.get('type') not in BLOCKS or 'activity' in block:
                    raise ValueError('block: unsupported type or activity payload')
                for field in ('title', 'text', 'formula'):
                    text(block.get(field, ''), 'block.' + field)
                strings(block.get('items', []), 'block.items')
                for row in sequence(block.get('rows', []), 'block.rows'):
                    strings(row, 'block.row', 20, 500)
                if 'graph' in block:
                    validate_graph(block['graph'])
                if 'visual' in block:
                    validate_visual(block['visual'])
    return book


def parse_import(source, expected_sha256):
    if not isinstance(source, str) or len(source.encode('utf-8')) > MAX_SOURCE_BYTES:
        raise ValueError('source: UTF-8 JSON must not exceed 512 KiB')
    digest = hashlib.sha256(source.replace('\r\n', '\n').encode('utf-8')).hexdigest()
    if not isinstance(expected_sha256, str) or digest != expected_sha256.lower():
        raise ValueError('source: SHA-256 mismatch')
    try:
        book = json.loads(source, parse_constant=_reject_constant, object_pairs_hook=_unique_object)
    except (json.JSONDecodeError, RecursionError) as error:
        raise ValueError('source: invalid JSON') from error
    # Older designer-authored BookData omitted schema_version while carrying
    # registered V2 activity blocks. Promote only that unambiguous legacy form;
    # explicitly declared V1 files still require an explicit migration.
    if 'schema_version' not in book:
        has_activity = False
        chapters = book.get('chapters', [])
        if isinstance(chapters, list):
            for chapter in chapters:
                pages = chapter.get('pages', []) if isinstance(chapter, dict) else []
                if isinstance(pages, list):
                    for page in pages:
                        blocks = page.get('blocks', []) if isinstance(page, dict) else []
                        if isinstance(blocks, list) and any(
                            isinstance(block, dict) and block.get('type') == 'activity'
                            for block in blocks
                        ):
                            has_activity = True
                            break
                if has_activity:
                    break
        if has_activity:
            book['schema_version'] = 2
    chapters = book.get('chapters', [])
    if isinstance(chapters, list):
        for chapter in chapters:
            if not isinstance(chapter, dict):
                continue
            graphs = []
            sections = chapter.get('sections', [])
            if isinstance(sections, list):
                graphs.extend(section.get('graph') for section in sections
                              if isinstance(section, dict) and isinstance(section.get('graph'), dict))
            pages = chapter.get('pages', [])
            if isinstance(pages, list):
                for page in pages:
                    blocks = page.get('blocks', []) if isinstance(page, dict) else []
                    if isinstance(blocks, list):
                        graphs.extend(block.get('graph') for block in blocks
                                      if isinstance(block, dict) and isinstance(block.get('graph'), dict))
            for graph in graphs:
                settings = graph.get('settings', {})
                parameters = settings.get('parameters', []) if isinstance(settings, dict) else []
                if not isinstance(parameters, list):
                    continue
                for parameter in parameters:
                    if (isinstance(parameter, dict) and parameter.get('id') == 'x'
                            and parameter.get('label') == '관찰 위치 x' and 'role' not in parameter):
                        if any(isinstance(other, dict) and
                               (other.get('id') == 'observed_x' or other.get('role') == 'observationX')
                               for other in parameters):
                            raise ValueError('graph: observation migration conflicts with existing parameter')
                        parameter['id'] = 'observed_x'
                        parameter['role'] = 'observationX'
    return validate_book(book), digest


def migrate_v1_to_v2(book):
    """Explicit lossless copy; never invent quiz answers or mutate author source."""
    validate_book(book)
    migrated = copy.deepcopy(book)
    migrated['schema_version'] = 2
    return validate_book(migrated)


def _reject_constant(_):
    raise ValueError('source: non-finite JSON is not supported')


def _unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('source: duplicate JSON keys are not supported')
        result[key] = value
    return result
