// Shared invocation is deliberately ordinary: installed Edge, no downloaded
// browser dependency, and no hard-coded Linux chromium path.
import { chromium } from 'playwright';
export function launchBrowser() {
  return process.platform === 'win32'
    ? chromium.launch({ channel: 'msedge', headless: true })
    : chromium.launch({ headless: true });
}
