"""Current v0.9-compatible acceptance entry point.

The polishing pass replaced the paginated Places/Album/Pause UI. Equivalent
coverage lives in the shared real-browser runners, including all 17 settings,
story seating, memories/save reload, Journey input, activity timing and motion.
Set NE_TEST_URL (broad smoke) / NE_URL (activity) to target a local preview.
Historical check counts are never reused.
"""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import json

ROOT = Path(__file__).resolve().parents[1]
node = shutil.which('node')
if not node:
    candidate = ROOT / '.tools/node-v22.23.5-win-x64/node.exe'
    if candidate.exists():
        node = str(candidate)
if not node:
    raise SystemExit('Node.js22.19+ or24 is required; run npm ci first.')
jobs = [
    ('review_polish.mjs', 'NE_TEST_OUTPUT', 'activities-v2/story'),
    ('review_journey.mjs', 'NE_UI_OUTPUT', 'activities-v2/ui'),
    ('review_activities.mjs', 'NE_ACTIVITY_OUTPUT', 'activities-v2/developer'),
]
if '--summarize-only' not in sys.argv:
    for runner, output_variable, relative in jobs:
        environment = os.environ.copy()
        if output_variable:
            environment[output_variable] = str(ROOT / 'tests/results' / relative)
        subprocess.run([node, str(ROOT / 'tests' / runner)], cwd=ROOT, env=environment, check=True)

groups = []
for _, _, directory in jobs:
    relative = directory + '/report.json'
    report = json.loads((ROOT / 'tests/results' / relative).read_text(encoding='utf-8'))
    if report.get('fatal') or report.get('errors') or report.get('missing') or report['passed'] != report['total']:
        raise SystemExit('Browser report has unresolved failures: ' + relative)
    groups.append({'report': relative, 'total': report['total'], 'passed': report['passed']})
summary = {
    'method': 'Current four-way scoring and climbing pass: real localhost Phaser, all 17 story/save/resize smoke, Journey, four timed/scored activities and fresh motion recordings. See child reports for exact methods.',
    'total': sum(group['total'] for group in groups),
    'passed': sum(group['passed'] for group in groups),
    'groups': groups,
}
(ROOT / 'tests/results/browser-v09-report.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
print(f"Current browser acceptance: {summary['passed']}/{summary['total']}")
