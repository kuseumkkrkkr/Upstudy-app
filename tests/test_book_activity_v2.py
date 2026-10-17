import copy
import pytest
from api.book_activity import validate_activity
from api.textbook_import import validate_book, migrate_v1_to_v2


def quiz():
    return dict(id='quiz-1', kind='quiz', prompt='Choose', options=['A', 'B'],
                correct_index=1, correct_feedback='Correct', incorrect_feedback='Try the hint', hints=['Compare distances'])


def book(activity):
    return dict(schema_version=2, title='Synthetic V2', chapters=[dict(title='Chapter', pages=[
        dict(id='p1', title='Practice', template='practice', blocks=[dict(type='activity', activity=activity)])])])


def test_registered_activities_and_lossless_migration():
    for value in [quiz(), dict(id='n', kind='quiz', prompt='Half?', answer=.5, tolerance=.001,
                              correct_feedback='Yes', incorrect_feedback='Retry'),
                  dict(id='s', kind='steps', prompt='Reason', steps=['First', 'Next', 'Last']),
                  dict(id='p', kind='parabolaDistance', prompt='Compare', p=2, x=4),
                  dict(id='v', kind='vectorOperation', prompt='Explore', operation='scalar',
                       ux=1, uy=-1, vx=2, vy=1, alpha=.5),
                  dict(id='ip', kind='vectorInnerProduct', prompt='Explore',
                       u_length=3, v_length=4, angle_deg=60),
                  dict(id='poly', kind='polygonAngleExplorer', prompt='Explore polygon angles',
                       hints=['Split it into triangles'], polygon=dict(min_sides=3, max_sides=12, initial_sides=6),
                       correct_feedback='Correct', incorrect_feedback='Try again'),
                  dict(id='tri', kind='triangleConstruction', prompt='Construct a triangle',
                       hints=['Compare sums'], triangle=dict(min_side=1, max_side=10,
                       initial_a=4, initial_b=5, initial_c=7),
                       correct_feedback='Correct', incorrect_feedback='Try again'),
                  dict(id='line', kind='numberLine', prompt='Place a number', hints=[],
                       number_line=dict(min=-2, max=2, step=.25, initial=-.5)),
                  dict(id='builder', kind='setBuilder', prompt='Select a set', hints=[],
                       set_builder=dict(universe=['0', '1', '2'], correct_elements=['2']),
                       correct_feedback='Correct', incorrect_feedback='Retry'),
                  dict(id='venn', kind='vennDiagram', prompt='Select regions', hints=[],
                       venn_diagram=dict(correct_regions=['a_only', 'intersection']),
                       correct_feedback='Correct', incorrect_feedback='Retry')]:
        assert validate_book(book(value)) == book(value)
    original = dict(title='V1', chapters=[dict(title='Keep', sections=[dict(title='Original', paragraphs=['Preserved'])])])
    frozen = copy.deepcopy(original)
    migrated = migrate_v1_to_v2(original)
    assert original == frozen and migrated == dict(original, schema_version=2)


@pytest.mark.parametrize('change', [dict(kind='html'), dict(script='alert(1)'), dict(correct_index=True),
                                  dict(correct_index=4), dict(answer=1), dict(options=['Only']),
                                  dict(hints=['x'] * 9), dict(prompt='')])
def test_invalid_quiz_is_rejected(change):
    with pytest.raises(ValueError):
        validate_activity(dict(quiz(), **change))


def test_versions_and_duplicate_activity_ids_rejected():
    value = book(quiz())
    for version in [1, 3, True, 2.0]:
        with pytest.raises(ValueError):
            validate_book(dict(value, schema_version=version))
    blocks = value['chapters'][0]['pages'][0]['blocks']
    blocks.append(copy.deepcopy(blocks[0]))
    with pytest.raises(ValueError, match='duplicate'):
        validate_book(value)


def test_candidate_metadata_and_semester_status_are_preserved():
    value = book(quiz())
    value.update({
        'schema_version': 2,
        'candidate_standard_codes': ['9수04-01'],
        'grade_semester_status': 'semester candidate; official semester assignment pending',
        'metadata': {
            'candidate_only': True,
            'source_bookdata': '중학수학1-2_2022개정_통합시범/source.json',
            'external_interactive_assets': ['중학수학1-2_2022개정_통합시범/polygon.html'],
            'official_code_existence': 'verified_in_2022_math_standards.json',
            'candidate_code_to_content_mapping': 'pending_review',
            'full_scope_review': 'pending',
            'teacher_review_status': 'pending',
            'math_review_status': 'pending_independent_review',
            'rights_status': 'pending_project_clearance',
            'publication_eligibility': 'not_eligible',
        },
    })
    assert validate_book(value) == value


@pytest.mark.parametrize('asset', ['/absolute/file.html', '../file.html', 'folder/../file.html', 'https://example.org/a.html'])
def test_candidate_external_assets_reject_unsafe_paths(asset):
    value = book(quiz())
    value['metadata'] = {'external_interactive_assets': [asset]}
    with pytest.raises(ValueError, match='safe relative path'):
        validate_book(value)


@pytest.mark.parametrize('p,x', [(0, 0), (4, 0), (2, 5), (float('inf'), 0)])
def test_geometry_is_bounded(p, x):
    with pytest.raises(ValueError):
        validate_activity(dict(id='p', kind='parabolaDistance', prompt='Compare', p=p, x=x))


@pytest.mark.parametrize('change', [dict(operation='matrix'), dict(ux=5), dict(vy=True),
                                    dict(alpha=.3), dict(alpha=float('nan')), dict(script='alert(1)')])
def test_vector_operation_is_registered_and_bounded(change):
    value = dict(id='v', kind='vectorOperation', prompt='Explore', operation='scalar',
                 ux=1, uy=-1, vx=2, vy=1, alpha=.5)
    with pytest.raises(ValueError):
        validate_activity(dict(value, **change))


@pytest.mark.parametrize('change', [dict(u_length=0), dict(v_length=6), dict(angle_deg=91),
                                    dict(angle_deg=True), dict(script='alert(1)')])
def test_vector_inner_product_is_registered_and_bounded(change):
    value = dict(id='ip', kind='vectorInnerProduct', prompt='Explore',
                 u_length=3, v_length=4, angle_deg=60)
    with pytest.raises(ValueError):
        validate_activity(dict(value, **change))


@pytest.mark.parametrize('polygon', [
    dict(min_sides=2, max_sides=12, initial_sides=6),
    dict(min_sides=3, max_sides=13, initial_sides=6),
    dict(min_sides=3, max_sides=8, initial_sides=9),
    dict(min_sides=True, max_sides=12, initial_sides=6),
])
def test_polygon_explorer_bounds_are_registered_and_bounded(polygon):
    value = dict(id='poly', kind='polygonAngleExplorer', prompt='Explore polygon angles',
                 hints=[], polygon=polygon, correct_feedback='Correct', incorrect_feedback='Try again')
    with pytest.raises(ValueError):
        validate_activity(value)


@pytest.mark.parametrize('triangle', [
    dict(min_side=0, max_side=10, initial_a=4, initial_b=5, initial_c=7),
    dict(min_side=1, max_side=11, initial_a=4, initial_b=5, initial_c=7),
    dict(min_side=2, max_side=10, initial_a=1, initial_b=5, initial_c=7),
    dict(min_side=True, max_side=10, initial_a=4, initial_b=5, initial_c=7),
    dict(min_side=1, max_side=10, initial_a=4, initial_b=5),
])
def test_triangle_construction_bounds_are_registered_and_bounded(triangle):
    value = dict(id='tri', kind='triangleConstruction', prompt='Construct', hints=[],
                 triangle=triangle, correct_feedback='Correct', incorrect_feedback='Retry')
    with pytest.raises(ValueError):
        validate_activity(value)


@pytest.mark.parametrize('kind,key,payload', [
    ('numberLine', 'number_line', dict(min=-2, max=2, step=.3, initial=0)),
    ('setBuilder', 'set_builder', dict(universe=['1', '1'], correct_elements=['1'])),
    ('vennDiagram', 'venn_diagram', dict(correct_regions=['a_only', 'invalid'])),
])
def test_supported_textbook_activities_reject_invalid_bounded_configs(kind, key, payload):
    value = dict(id='bounded', kind=kind, prompt='Explore', hints=[])
    value[key] = payload
    if kind != 'numberLine':
        value.update(correct_feedback='Correct', incorrect_feedback='Retry')
    with pytest.raises(ValueError):
        validate_activity(value)
