"""V2 registered native activities; never accept author HTML, JS, or executable math."""
import math
from api.book_function_explorer import KINDS as EXPLORER_KINDS, validate_explorer


def validate_activity(value):
    def fields(obj, allowed):
        if not isinstance(obj, dict) or set(obj) - set(allowed.split()):
            raise ValueError('activity: unsupported fields or invalid object')

    def text(value, limit=2000):
        if not isinstance(value, str) or not value.strip() or len(value) > limit:
            raise ValueError('activity: bounded nonempty text required')

    def texts(value, low, high):
        if not isinstance(value, list) or not low <= len(value) <= high:
            raise ValueError('activity: invalid list size')
        for item in value:
            text(item)

    def number(value):
        if type(value) not in (int, float) or not math.isfinite(value) or abs(value) > 1e6:
            raise ValueError('activity: bounded finite number required')

    if not isinstance(value, dict):
        raise ValueError('activity: object required')
    kind = value.get('kind')
    common = 'id kind prompt hints'
    if kind == 'quiz':
        fields(value, common + ' options correct_index answer tolerance correct_feedback incorrect_feedback')
        for field in ('correct_feedback', 'incorrect_feedback'):
            text(value.get(field))
        if 'options' in value:
            texts(value['options'], 2, 6)
            index = value.get('correct_index')
            if type(index) is not int or not 0 <= index < len(value['options']):
                raise ValueError('activity: invalid correct_index')
            if 'answer' in value or 'tolerance' in value:
                raise ValueError('activity: mixed quiz modes')
        else:
            number(value.get('answer'))
            number(value.get('tolerance', 0))
            if value.get('tolerance', 0) < 0 or 'correct_index' in value:
                raise ValueError('activity: invalid numeric answer')
    elif kind in EXPLORER_KINDS:
        fields(value, common + ' explorer')
        validate_explorer(kind, value.get('explorer'))
    elif kind == 'discreteExperiment':
        fields(value, common + ' experiment')
        experiment = value.get('experiment')
        fields(experiment, 'outcomes max_trials batch_sizes')
        outcomes = experiment.get('outcomes')
        if not isinstance(outcomes, list) or not 2 <= len(outcomes) <= 32:
            raise ValueError('activity: experiment requires 2..32 outcomes')
        labels, total_weight = set(), 0
        for outcome in outcomes:
            fields(outcome, 'label weight success')
            label = outcome.get('label')
            text(label, 120)
            weight = outcome.get('weight', 1)
            number(weight)
            if weight < 0 or type(outcome.get('success')) is not bool or label in labels:
                raise ValueError('activity: invalid or duplicate outcome')
            labels.add(label)
            total_weight += weight
        if total_weight <= 0:
            raise ValueError('activity: positive total weight required')
        maximum = experiment.get('max_trials', 10000)
        if type(maximum) is not int or not 1 <= maximum <= 100000:
            raise ValueError('activity: invalid trial limit')
        batches = experiment.get('batch_sizes', [1])
        if not isinstance(batches, list) or not 1 <= len(batches) <= 4:
            raise ValueError('activity: invalid batch sizes')
        if any(type(n) is not int or not 1 <= n <= min(1000, maximum) for n in batches) or len(set(batches)) != len(batches):
            raise ValueError('activity: invalid or duplicate batch sizes')
    elif kind == 'statisticsEstimator':
        fields(value, common + ' statistics')
        statistics = value.get('statistics')
        if not isinstance(statistics, dict):
            raise ValueError('activity: statistics object required')
        if statistics.get('mode') == 'mean':
            fields(statistics, 'mode sample_values')
            samples = statistics.get('sample_values')
            if not isinstance(samples, list) or not 1 <= len(samples) <= 200:
                raise ValueError('activity: sample requires 1..200 values')
            for sample in samples:
                number(sample)
        elif statistics.get('mode') == 'proportion':
            fields(statistics, 'mode successes trials')
            successes, trials = statistics.get('successes'), statistics.get('trials')
            if type(trials) is not int or not 1 <= trials <= 100000 or type(successes) is not int or not 0 <= successes <= trials:
                raise ValueError('activity: invalid sample counts')
        else:
            raise ValueError('activity: unsupported estimation mode')
    elif kind == 'numberLine':
        fields(value, common + ' number_line')
        line = value.get('number_line')
        fields(line, 'min max step initial')
        low, high, step, initial = (line.get(name) for name in ('min', 'max', 'step', 'initial'))
        for item in (low, high, step, initial):
            number(item)
        divisions = (high - low) / step if step > 0 else 0
        offset = (initial - low) / step if step > 0 else -1
        if (low >= high or not 0 < step <= high - low or not low <= initial <= high
                or not 1 <= divisions <= 1000 or not math.isclose(divisions, round(divisions), abs_tol=1e-9)
                or not math.isclose(offset, round(offset), abs_tol=1e-9)):
            raise ValueError('activity: invalid bounded number line')
    elif kind == 'setBuilder':
        fields(value, common + ' set_builder correct_feedback incorrect_feedback')
        config = value.get('set_builder')
        fields(config, 'universe correct_elements')
        universe, correct = config.get('universe'), config.get('correct_elements')
        if (not isinstance(universe, list) or not 1 <= len(universe) <= 16
                or any(not isinstance(item, str) or not item or len(item) > 80 for item in universe)
                or len(set(universe)) != len(universe)
                or not isinstance(correct, list) or not 1 <= len(correct) <= len(universe)
                or any(item not in universe for item in correct) or len(set(correct)) != len(correct)):
            raise ValueError('activity: invalid set-builder universe or answer')
        text(value.get('correct_feedback'))
        text(value.get('incorrect_feedback'))
    elif kind == 'vennDiagram':
        fields(value, common + ' venn_diagram correct_feedback incorrect_feedback')
        config = value.get('venn_diagram')
        fields(config, 'correct_regions')
        regions = config.get('correct_regions')
        allowed_regions = {'a_only', 'intersection', 'b_only', 'outside'}
        if (not isinstance(regions, list) or not 1 <= len(regions) <= 4
                or any(not isinstance(region, str) or region not in allowed_regions for region in regions)
                or len(set(regions)) != len(regions)):
            raise ValueError('activity: invalid Venn regions')
        text(value.get('correct_feedback'))
        text(value.get('incorrect_feedback'))
    elif kind == 'polygonAngleExplorer':
        fields(value, common + ' polygon correct_feedback incorrect_feedback')
        polygon = value.get('polygon')
        fields(polygon, 'min_sides max_sides initial_sides')
        minimum, maximum, initial = (
            polygon.get('min_sides'), polygon.get('max_sides'), polygon.get('initial_sides')
        )
        if (type(minimum) is not int or type(maximum) is not int
                or type(initial) is not int or minimum < 3 or maximum > 12
                or minimum > initial or initial > maximum):
            raise ValueError('activity: polygon sides must be bounded integers 3..12')
        text(value.get('correct_feedback'))
        text(value.get('incorrect_feedback'))
    elif kind == 'triangleConstruction':
        fields(value, common + ' triangle correct_feedback incorrect_feedback')
        triangle = value.get('triangle')
        fields(triangle, 'min_side max_side initial_a initial_b initial_c')
        minimum, maximum = triangle.get('min_side'), triangle.get('max_side')
        sides = [triangle.get(name) for name in ('initial_a', 'initial_b', 'initial_c')]
        if (type(minimum) is not int or type(maximum) is not int
                or minimum < 1 or maximum > 10 or minimum > maximum
                or any(type(side) is not int or not minimum <= side <= maximum for side in sides)):
            raise ValueError('activity: triangle sides must be bounded integers 1..10')
        text(value.get('correct_feedback'))
        text(value.get('incorrect_feedback'))
    elif kind in ('coordinatePoint', 'coordinateWalk'):
        fields(value, common + ' x y' + (' duration_ms' if kind == 'coordinateWalk' else ''))
        if kind == 'coordinateWalk' and (type(value.get('duration_ms')) is not int or value['duration_ms'] != 1500):
            raise ValueError('activity: coordinate walk duration must be integer 1500ms')
        for name in ('x', 'y'):
            if type(value.get(name)) is not int or not -5 <= value[name] <= 5:
                raise ValueError('activity: coordinates require integers -5..5')
    elif kind == 'vectorOperation':
        fields(value, common + ' operation ux uy vx vy alpha')
        if value.get('operation') not in ('add', 'subtract', 'scalar'):
            raise ValueError('activity: unsupported plane vector operation')
        for name in ('ux', 'uy', 'vx', 'vy'):
            if type(value.get(name)) is not int or not -4 <= value[name] <= 4:
                raise ValueError('activity: vector components require integers -4..4')
        alpha = value.get('alpha')
        number(alpha)
        if not -2 <= alpha <= 2 or not math.isclose(alpha * 2, round(alpha * 2), rel_tol=0, abs_tol=1e-9):
            raise ValueError('activity: scalar coefficient requires half steps in -2..2')
    elif kind == 'vectorInnerProduct':
        fields(value, common + ' u_length v_length angle_deg')
        for name in ('u_length', 'v_length'):
            if type(value.get(name)) is not int or not 1 <= value[name] <= 5:
                raise ValueError('activity: vector magnitudes require integers 1..5')
        angle = value.get('angle_deg')
        if type(angle) is not int or not 0 <= angle <= 180 or angle % 15:
            raise ValueError('activity: included angle requires 15-degree steps in 0..180')
    elif kind == 'setOperations':
        fields(value, common + ' universe set_a set_b operation')
        if value.get('universe') != [1, 2, 3, 4, 5, 6] or any(type(n) is not int for n in value['universe']):
            raise ValueError('activity: set universe requires integer 1..6')
        for name in ('set_a', 'set_b'):
            members = value.get(name)
            if (not isinstance(members, list) or len(members) > 6
                    or any(type(n) is not int or n not in range(1, 7) for n in members)
                    or len(set(members)) != len(members)):
                raise ValueError('activity: invalid set membership')
        if value.get('operation') not in ('intersection', 'union', 'difference', 'complement'):
            raise ValueError('activity: unsupported set operation')
    elif kind in ('rightTriangle', 'polynomialArea'):
        fields(value, common + ' a b')
        maximum = 8 if kind == 'polynomialArea' else 12
        for name in ('a', 'b'):
            number(value.get(name))
            if type(value[name]) is not int or not 1 <= value[name] <= maximum:
                raise ValueError(f'activity: a,b require integers 1..{maximum}')
    elif kind == 'squareRootNumberLine':
        fields(value, common + ' min max')
        if type(value.get('min')) is not int or value['min'] != 1 or type(value.get('max')) is not int or value['max'] != 25:
            raise ValueError('activity: square root number line requires integer bounds 1..25')
    elif kind == 'disclosure':
        fields(value, common + ' content')
        text(value.get('content'))
    elif kind == 'steps':
        fields(value, common + ' steps')
        texts(value.get('steps'), 1, 12)
    elif kind == 'parabolaDistance':
        fields(value, common + ' p x')
        for name, low, high in [('p', .5, 3), ('x', -4, 4)]:
            number(value.get(name))
            if not low <= value[name] <= high:
                raise ValueError('activity: parabola parameter out of range')
    else:
        raise ValueError('activity: unsupported registered kind')
    text(value.get('id'), 80)
    text(value.get('prompt'))
    texts(value.get('hints', []), 0, 8)
    return value
