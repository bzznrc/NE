// Shared invocation is deliberately ordinary: installed Edge, no downloaded
// browser dependency, and no hard-coded Linux chromium path.
import { chromium } from 'playwright';
export function launchBrowser(options = {}) {
  return process.platform === 'win32'
    ? chromium.launch({ channel: 'msedge', headless: true, ...options })
    : chromium.launch({ headless: true, ...options });
}
