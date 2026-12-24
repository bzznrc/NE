import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { launchBrowser, enterGroupName } from '../scripts/browser-tool.mjs';
import { bundle } from '../scripts/build-portable.mjs';
import { finishScript, visitJourney } from './story-driver.mjs';

const url = new URL(process.env.NE_URL ?? 'http://127.0.0.1:5173/');
const away = new URL('/__ne_score_review_elsewhere', url.protocol === 'file:' ? 'http://127.0.0.1:5173/' : url);
const host = url.protocol === 'file:' ? 'portable' : url.port === '4173' ? 'production' : 'developer';
const output = process.env.NE_SCORE_OUTPUT ?? `tests/results/music/${host}.json`;
const { LIVE_UI } = vm.runInNewContext(bundle('src/ui/Interface.ts'));
const browser = await launchBrowser({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
const checks = [], errors = [], arrangements = [], transitions = [];
const state = page => page.evaluate(() => window.__NE__.snapshot());
const audio = page => page.evaluate(() => window.__scoreProbe.read());

function check(name, passed) {
  checks.push({ name, passed: !!passed });
  console.log((passed ? 'PASS' : 'FAIL') + ' ' + name);
  assert.ok(passed, name);
}

async function click(page, x, y) {
  const box = await page.locator('canvas').boundingBox();
  assert.ok(box);
  await page.mouse.click(box.x + x * box.width / 1672, box.y + y * box.height / 941);
}

async function audible(page, region) {
  try {
    await page.waitForFunction(expected => {
      const music = window.__NE__?.snapshot().music;
      return music?.phase === 'playing' && music.playingRegion === expected
        && music.loopPosition > 1.25 && window.__scoreProbe.read().rms > .0005;
    }, region, { timeout: 30000 });
  } catch (error) {
    const snapshot = await state(page);
    throw new Error(`The ${region} score was not audible in ${snapshot.scene}: ${JSON.stringify({ music: snapshot.music, audio: await audio(page) })}`, { cause: error });
  }
  const heard = await audio(page);
  arrangements.push({ region, ...heard, ...((await state(page)).music) });
  return heard;
}

async function quiet(page) {
  await page.waitForFunction(() => window.__scoreProbe.read().rms < .00005);
}

async function checkTransition(page, from, to, sameRegion = false) {
  await page.waitForFunction(() => window.__scoreProbe.read().gain > .96);
  const frames = await page.evaluate(() => window.__scoreProbe.transitionFrames());
  const settled = await audio(page);
  transitions.push({ from, to, frames, settledGain: settled.gain });
  const outgoing = frames.filter(frame => frame.scene === from);
  const incoming = frames.filter(frame => frame.scene === to);
  const minimum = Math.min(...frames.map(frame => frame.gain));
  check(`The live score fades down from ${from} and back up in ${to}`,
    outgoing.some(frame => frame.gain > minimum + .35) && minimum < .32
    && (sameRegion ? incoming.some(frame => frame.gain > .9) : settled.gain > .96)
    && frames.some(frame => frame.rms > .0005));
}

try {
  const context = await browser.newContext({ viewport: { width: 900, height: 600 }, hasTouch: true });
  await context.routeWebSocket('**', socket => socket.onMessage(() => {}));
  await context.route(away.href, route => route.fulfill({ contentType: 'text/html', body: '<title>Another page</title>' }));
  await context.addInitScript(() => {
    if (!sessionStorage.getItem('ne-score-fixture')) {
      localStorage.setItem('ne.v06', JSON.stringify({
        version: 6, sceneId: 'amsterdam-apartment', visited: ['amsterdam-apartment'],
        memories: ['future-score-fixture-memory'], scenes: {}, activityBests: { climb: 511 },
      }));
      sessionStorage.setItem('ne-score-fixture', '1');
    }

    // Sample the real final gain bus. Offline rendering never reaches this destination.
    let contexts = 0, analyser, outputGain, frames = [];
    const loops = [], BaseAudioContext = window.AudioContext;
    window.AudioContext = class extends BaseAudioContext {
      constructor(...args) { super(...args); contexts++; }
      createBufferSource() {
        const source = super.createBufferSource(), start = source.start.bind(source), stop = source.stop.bind(source);
        let loop;
        source.start = (...args) => {
          if (source.loop) {
            loop = { seconds: source.buffer.duration, channels: source.buffer.numberOfChannels, starts: args[0] ?? this.currentTime };
            loops.push(loop);
          }
          return start(...args);
        };
        source.stop = (...args) => {
          if (loop) loop.ends = args[0] ?? this.currentTime;
          return stop(...args);
        };
        return source;
      }
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (destination, ...ports) {
      const result = connect.call(this, destination, ...ports);
      if (destination instanceof AudioDestinationNode && this.context instanceof BaseAudioContext) {
        outputGain = this.gain;
        analyser = this.context.createAnalyser();
        analyser.fftSize = 1024;
        connect.call(this, analyser);
      }
      return result;
    };
    const samples = new Float32Array(1024);
    function rms() {
      analyser?.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      return Math.sqrt(energy / samples.length);
    }
    window.__scoreProbe = {
      read: () => ({ contexts, loops: [...loops], rms: rms(), gain: outputGain?.value ?? null }),
      transitionFrames: () => frames,
      traceTransition() {
        const trace = [];
        frames = trace;
        const step = () => {
          const snapshot = window.__NE__?.snapshot();
          if (snapshot?.transitioning || trace.length) {
            trace.push({ scene: snapshot.scene, fade: snapshot.fade, gain: outputGain.value, rms: rms() });
            if (!snapshot.transitioning) return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
    };
    window.addEventListener('pageshow', event => { window.__scoreBackCache = event.persisted; });
  });

  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url.href);
  await enterGroupName(page);
  await page.bringToFront();
  check('The title waits for real input before opening an audio context',
    (await state(page)).music.phase === 'locked' && (await audio(page)).contexts === 0);

  await visitJourney(page, 'modena-2019');
  const italy = await audible(page, 'italy');
  check('Starting from Journey unlocks the live stereo score',
    italy.contexts === 1 && italy.loops.length === 1 && italy.loops[0].channels === 2);

  await finishScript(page);
  await page.waitForTimeout(600);
  const beforeJourney = (await state(page)).music;
  await page.keyboard.press('j');
  await page.waitForFunction(initialLevel => {
    const snapshot = window.__NE__.snapshot();
    return snapshot.mode === 'journey' && snapshot.music.level < initialLevel;
  }, beforeJourney.level);
  const journey = (await state(page)).music;
  check('Journey softens the music without restarting it', journey.level < beforeJourney.level && journey.phase === 'playing');
  await page.evaluate(() => window.__scoreProbe.traceTransition());
  await visitJourney(page, 'turin-square');
  await page.waitForFunction(level => window.__NE__.snapshot().music.level === level, beforeJourney.level);
  await checkTransition(page, 'modena-2019', 'turin-square', true);
  const turin = (await state(page)).music;
  check('Modena and Turin use one uninterrupted arrangement',
    turin.playingRegion === 'italy' && turin.loopPosition > beforeJourney.loopPosition && (await audio(page)).loops.length === 1);
  await visitJourney(page, 'turin-apartment');
  await page.waitForFunction(worldLevel => {
    const snapshot = window.__NE__.snapshot();
    return snapshot.mode === 'dialogue' && snapshot.music.level < worldLevel;
  }, turin.level);
  check('Dialogue lowers the same score bus', (await state(page)).music.level < turin.level && (await audio(page)).loops.length === 1);

  await page.evaluate(() => window.__scoreProbe.traceTransition());
  await visitJourney(page, 'windsor-town');
  await checkTransition(page, 'turin-apartment', 'windsor-town');
  const britain = await audible(page, 'uk');
  check('The former regional loop ends within the musical handoff', britain.loops[0].ends <= britain.loops[1].starts + .16);
  await visitJourney(page, 'vonder-apartment', 13);
  check('Windsor and the later Vonder visit share the UK loop without a second start',
    (await state(page)).music.playingRegion === 'uk' && (await audio(page)).loops.length === britain.loops.length);
  await visitJourney(page, 'tokyo-night');
  await audible(page, 'vietnam');
  await visitJourney(page, 'osaka-sushi');
  const japan = await audible(page, 'japan');
  await visitJourney(page, 'toya-farm');
  check('Osaka and Toya share the Japan arrangement without a second start',
    (await state(page)).music.playingRegion === 'japan' && (await audio(page)).loops.length === japan.loops.length);

  await visitJourney(page, 'tenerife-coast');
  const tenerife = await audible(page, 'tenerife');
  await finishScript(page);
  const next = (await state(page)).interactions.find(action => action.id === '@next');
  assert.ok(next?.enabled);
  await click(page, next.marker.x, next.marker.y);
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'silent');
  await quiet(page);
  check('The black-screen call releases the Tenerife loop and the output bus is silent',
    (await state(page)).music.playingRegion === null && (await audio(page)).loops.length === tenerife.loops.length);
  const endOfCall = Date.now() + 30000;
  while (Date.now() < endOfCall && (await state(page)).interlude) {
    if ((await state(page)).interlude?.line) await page.keyboard.press('e');
    else await page.waitForTimeout(70);
  }
  assert.ok(!(await state(page)).interlude, 'The call advances through its authored lines into Amsterdam');
  const amsterdam = await audible(page, 'amsterdam');
  check('The six regional loops take turns on a single audio context',
    amsterdam.contexts === 1 && amsterdam.loops.length === 6 && arrangements.length === 6);

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'paused');
  const paused = (await state(page)).music;
  await page.waitForTimeout(260);
  check('Focus loss pauses audio position', Math.abs((await state(page)).music.loopPosition - paused.loopPosition) < .05);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'playing');
  check('Focus return resumes the same loop', (await audio(page)).loops.length === amsterdam.loops.length);

  await page.goto(away.href);
  await page.evaluate(() => history.back());
  await page.waitForURL(url.href, { waitUntil: 'commit' });
  await enterGroupName(page, { back: true });
  const cached = await page.evaluate(() => window.__scoreBackCache === true);
  if (cached) {
    await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'playing');
    check('Browser Back resumes the cached Amsterdam loop without opening a new context',
      (await state(page)).music.playingRegion === 'amsterdam' && (await audio(page)).loops.length === amsterdam.loops.length && (await audio(page)).contexts === 1);
  } else {
    check('Browser Back fresh load obeys startup autoplay policy',
      (await state(page)).scene === 'modena-2019' && (await state(page)).music.phase === 'locked');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.waitForFunction(() => window.__NE__.snapshot().mode !== 'title' && !window.__NE__.snapshot().transitioning);
    await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'playing');
  }

  const playSaveBefore = await page.evaluate(() => localStorage.getItem('ne.v06'));
  const icon = LIVE_UI.music;
  await click(page, icon.x + icon.w / 2, icon.y + icon.h / 2);
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'muted');
  await quiet(page);
  check('The music button mutes the real output and leaves the gameplay save bytes alone',
    await page.evaluate(save => localStorage.getItem('ne.v06') === save && localStorage.getItem('ne.music-muted') === '1', playSaveBefore));
  await page.keyboard.press('v');
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'playing' && window.__scoreProbe.read().rms > .0005);
  await page.keyboard.press('v');
  await page.reload();
  await enterGroupName(page);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.waitForFunction(() => window.__NE__.snapshot().mode !== 'title' && !window.__NE__.snapshot().transitioning);
  check('Reload observes the separate mute preference while preserving progress',
    (await state(page)).music.muted && (await audio(page)).contexts === 0
    && (await state(page)).memories.includes('future-score-fixture-memory'));

  // Edge has no iPad audio routing. Exercise the session contract separately
  // from the unmodified browser run above, keeping the real context and output.
  await page.evaluate(() => {
    if (!navigator.audioSession) Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
  });
  const sessionType = () => page.evaluate(() => navigator.audioSession.type);
  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  await canvas.tap({ position: { x: (icon.x + icon.w / 2) * box.width / 1672, y: (icon.y + icon.h / 2) * box.height / 941 } });
  await page.waitForFunction(() => window.__scoreProbe.read().rms > .0005);
  check('Touch unmute requests media playback', await sessionType() === 'playback');
  await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    // Suppress the synthetic click. Touchend must recover a missed focus event.
    document.querySelector('canvas').addEventListener('touchend', e => e.preventDefault(), { passive: false, once: true });
  });
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'paused');
  check('Blur releases the playback session', await sessionType() === 'auto');
  await canvas.tap({ position: { x: 8, y: 8 } });
  await page.waitForFunction(() => window.__NE__.snapshot().music.phase === 'playing' && window.__scoreProbe.read().rms > .0005);
  const recovered = await audio(page);
  check('A tap without a click recovers the original output after interruption',
    await sessionType() === 'playback' && recovered.contexts === 1 && recovered.loops.length === 1);
  await page.keyboard.press('v');
  check('Mute releases the playback session', await sessionType() === 'auto');
  check('Musical score playback has no browser page errors', errors.length === 0);
} finally {
  await browser.close();
  await fs.mkdir(path.dirname(output), { recursive: true });
  await fs.writeFile(output, JSON.stringify({ host, url: url.href, checks, arrangements, transitions, errors }, null, 2));
}
