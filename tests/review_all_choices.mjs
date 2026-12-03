import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { launchBrowser } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { finishScript, visitJourney } from './story-driver.mjs';

const { sceneList } = vm.runInNewContext(bundle('src/content/scenes.ts'));
const { journeyStops } = vm.runInNewContext(bundle('src/content/journey.ts'));
const { LIVE_UI } = vm.runInNewContext(bundle('src/ui/Interface.ts'));
const { ACTIVITY_UI } = vm.runInNewContext(bundle('src/render/ActivityStage.ts'));
const expected = [
  ['modena-2019', ['enrico']],
  ['windsor-town', ['my-door', 'work', 'visits']],
  ['windsor-long-walk', ['book']],
  ['turin-square', []],
  ['turin-apartment', ['dinner', 'stove']],
  ['wembley-olympic-way', ['stadium']],
  ['vonder-apartment', ['games']],
  ['vonder-common', ['birthday']],
  ['castle-garden', []],
  ['castle-top-rope', ['ropes', 'group', 'climb']],
  ['tokyo-night', []],
  ['osaka-sushi', ['sushi']],
  ['toya-lake', ['view']],
  ['toya-farm', ['icecream']],
  ['vonder-apartment', ['kitchen']],
  ['tenerife-coast', ['surf-marker', 'windsurf-marker']],
  ['amsterdam-canal', ['canal']],
  ['amsterdam-apartment', ['home']],
];
const activityKinds = { games: 'platformer', climb: 'climb', view: 'canoe', 'surf-marker': 'surf', 'windsurf-marker': 'windsurf' };
const entrySections = {
  'windsor-long-walk': 'running', 'turin-apartment': 'news',
  'castle-garden': 'arrival', 'castle-top-rope': 'yingruo',
};
const fixture = {
  version: 6, sceneId: 'amsterdam-apartment',
  visited: [...new Set(expected.map(([scene]) => scene))],
  memories: ['future-choice-audit-memory'], activityBests: { climb: 4321 },
  scenes: Object.fromEntries(sceneList.map(scene => [scene.location.id, {
    completedConversation: true,
    observations: ['future-choice-audit-observation'],
    scriptSections: ['future-choice-audit-section', ...scene.script.sections.map(section => section.id)],
    completedActions: [
      ...scene.script.sections.map(section => 'repeat:' + section.id),
      ...Object.values(activityKinds).map(activity => 'activity:' + activity),
    ],
  }])),
};
const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
const output = process.env.NE_ALL_CHOICES_OUTPUT ?? 'tests/results/all-choices/developer';
const [width, height] = (process.env.NE_ALL_CHOICES_VIEWPORT ?? '1440x736').split('x').map(Number);
const read = page => page.evaluate(() => window.__NE__.snapshot());
const choices = snapshot => snapshot.interactions.filter(action => action.action !== 'travel');
const center = rect => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
const errors = [], visits = [], replayChecks = [], activities = [];

async function mouseAt(page, action, point) {
  const box = await page.locator('#game-root canvas').last().boundingBox();
  assert.ok(box);
  await page.mouse[action](box.x + point.x * box.width / 1672, box.y + point.y * box.height / 941);
}

async function checkHit(page, point, enabled = true, title = '') {
  await mouseAt(page, 'move', { x: 820, y: 460 });
  await mouseAt(page, 'move', point);
  const hit = await page.locator('#game-root canvas').last().evaluate(canvas => ({ cursor: canvas.style.cursor, title: canvas.title }));
  assert.deepEqual(hit, { cursor: enabled ? 'pointer' : 'default', title });
}

async function checkArrival(page, stop, ids) {
  const snapshot = await read(page);
  assert.equal(snapshot.script.currentSectionId, null, stop.sceneId + ' already completed its entry');
  assert.equal(snapshot.mode, 'world');
  const row = choices(snapshot);
  assert.deepEqual(row.map(choice => choice.id), ids, stop.sceneId + ' choices');
  if (row.length) {
    assert.equal((row[0].hit.x + row.at(-1).hit.x + row.at(-1).hit.w) / 2, 836);
    assert.ok(row.every(choice => choice.enabled && choice.hit.y === 838 && choice.hit.h === 62));
  }
  await page.waitForFunction(row => row.every(choice => window.__choiceAuditText.some(item =>
    item.y >= 838 && item.y <= 900 && item.x === choice.marker.x && (item.text === choice.label
      || (item.text.endsWith('\u2026') && choice.label.startsWith(item.text.slice(0, -1)))))), row);
  for (const choice of row) {
    assert.equal(choice.kind, activityKinds[choice.id] ? 'activity' : 'choice');
    await checkHit(page, choice.marker);
  }
  const arrows = snapshot.interactions.filter(action => action.action === 'travel');
  assert.deepEqual(arrows.map(action => [action.id, action.enabled]), [['@previous', !!stop.previous], ['@next', !!stop.next]]);
  for (const arrow of arrows) await checkHit(page, arrow.marker, arrow.enabled);
  await checkHit(page, center(LIVE_UI.journey), true, 'Journey');
  await checkHit(page, center(LIVE_UI.replay), true, 'Replay this scene');
  assert.ok((await page.evaluate(() => window.__choiceAuditText)).every(({ text }) => !/^E\s*\/\s*click/i.test(text)));
  if (stop.sceneId === 'tokyo-night') {
    assert.equal(snapshot.route.place, 'Vietnam · Hanoi');
    assert.deepEqual([snapshot.player.pose, snapshot.companion.pose], ['sit', 'sit']);
    const titles = await page.evaluate(() => window.__choiceAuditText.map(item => item.text));
    assert.ok(titles.includes('Hanoi') && titles.includes('Concon House'));
  }
  return row;
}

await fs.mkdir(output, { recursive: true });
const browser = await launchBrowser();
try {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  await context.routeWebSocket('**', socket => socket.onMessage(() => {}));
  await context.addInitScript(saved => {
    if (!sessionStorage.getItem('all-choice-audit')) {
      localStorage.setItem('ne.v06', JSON.stringify(saved));
      sessionStorage.setItem('all-choice-audit', '1');
    }
    window.__choiceAuditText = [];
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.width === 1672 && this.canvas.height === 941 && args[0] === 0 && args[1] === 0) window.__choiceAuditText = [];
      return clear.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.fillText = function (label, x, y, ...rest) {
      if (this.canvas.width === 1672 && this.canvas.height === 941) window.__choiceAuditText.push({ text: String(label), x, y });
      return fillText.call(this, label, x, y, ...rest);
    };
  }, fixture);
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(url.href, { waitUntil: 'commit' });
  assert.deepEqual(Array.from(journeyStops, stop => stop.sceneId), expected.map(([scene]) => scene));
  for (const [index, [scene, ids]] of expected.entries()) {
    const stop = journeyStops[index];
    await visitJourney(page, scene, stop.flowIndex);
    const row = await checkArrival(page, stop, ids);
    visits.push({ scene, flowIndex: stop.flowIndex, labels: row.map(choice => choice.label) });
    await page.screenshot({ path: `${output}/${String(index + 1).padStart(2, '0')}-${scene}.png` });
    if (entrySections[scene]) {
      await mouseAt(page, 'click', center(LIVE_UI.replay));
      await page.waitForFunction(section => window.__NE__.snapshot().script.currentSectionId === section, entrySections[scene]);
      const during = await read(page);
      assert.deepEqual(during.interactions.map(action => action.id), ['@previous', '@next']);
      await finishScript(page);
      await checkArrival(page, stop, ids);
      replayChecks.push({ scene, section: entrySections[scene] });
    }
    for (const choice of row.filter(item => item.kind === 'activity')) {
      const current = choices(await read(page)).find(item => item.id === choice.id);
      assert.ok(current, choice.label + ' stays available until played');
      const kind = activityKinds[choice.id];
      await mouseAt(page, 'click', current.marker);
      if (current.sequence) {
        await page.waitForFunction(({ section, kind }) => {
          const state = window.__NE__.snapshot();
          return state.timing?.kind === kind || state.script.currentSectionId === section;
        }, { section: current.sequence, kind });
        await finishScript(page);
      }
      await page.waitForFunction(kind => window.__NE__.snapshot().timing?.kind === kind, kind);
      await page.waitForFunction(() => window.__choiceAuditText.some(item => item.text === 'Start · Enter'));
      await mouseAt(page, 'click', center(ACTIVITY_UI.exit));
      await page.waitForFunction(() => !window.__NE__.snapshot().timing);
      await finishScript(page);
      activities.push(kind);
    }
  }
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('ne.v06')));
  assert.ok(save.memories.includes('future-choice-audit-memory'));
  assert.equal(save.activityBests.climb, 4321);
  assert.ok(save.scenes['osaka-sushi'].scriptSections.includes('future-choice-audit-section'));
  assert.ok(save.scenes['osaka-sushi'].observations.includes('future-choice-audit-observation'));
  assert.deepEqual(errors, []);
  console.log(`PASS ${visits.length} chapter visits, ${replayChecks.length} automatic openings on replay, ${activities.length} game choice clicks (${url.protocol})`);
} finally {
  await fs.writeFile(`${output}/report.json`, JSON.stringify({ url: url.href, width, height, visits, replayChecks, activities, errors }, null, 2));
  await browser.close();
}
