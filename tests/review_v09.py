"""Run the current browser acceptance checks from the original Python entry point."""
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
node = shutil.which('node') or ROOT / '.tools/node-v22.23.5-win-x64/node.exe'
environment = os.environ.copy()
if 'NE_URL' not in environment and 'NE_TEST_URL' in environment:
    environment['NE_URL'] = environment['NE_TEST_URL']
jobs = [
    ('review_v2_story.mjs', 'NE_V2_STORY_OUTPUT', 'story', 'story-report.json'),
    ('review_v2_gameplay.mjs', 'NE_V2_OUTPUT', 'gameplay', 'report.json'),
]
groups = []
for runner, variable, name, filename in jobs:
    output = Path(environment.get(variable, ROOT / 'tests/results/browser-v09' / name))
    if not output.is_absolute():
        output = ROOT / output
    if '--summarize-only' not in sys.argv:
        subprocess.run([node, ROOT / 'tests' / runner], cwd=ROOT,
                       env={**environment, variable: str(output)}, check=True)
    path = output / filename
    report = json.loads(path.read_text(encoding='utf-8'))
    checks = report.get('checks', [])
    total = report.get('total', len(checks))
    passed = report.get('passed', sum(check['pass'] for check in checks))
    if not total or passed != total or report.get('fatal') or report.get('errors'):
        raise SystemExit(f'Browser acceptance failed in {path}')
    groups.append({'report': os.path.relpath(path, ROOT), 'total': total, 'passed': passed})
summary = {'method': 'Real browser story playback and gameplay verification.',
           'total': sum(group['total'] for group in groups),
           'passed': sum(group['passed'] for group in groups), 'groups': groups}
(ROOT / 'tests/results/browser-v09-report.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
print(f"Browser acceptance {summary['passed']}/{summary['total']}")
