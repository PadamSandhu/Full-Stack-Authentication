const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost:3000/'
});

const raf = (callback: (time: number) => void) => setTimeout(() => callback(Date.now()), 0);
const caf = (id: any) => clearTimeout(id);

dom.window.requestAnimationFrame = raf;
dom.window.cancelAnimationFrame = caf;

const globalAny = global as any;
globalAny.window = dom.window;
globalAny.document = dom.window.document;
globalAny.HTMLElement = dom.window.HTMLElement;
globalAny.localStorage = dom.window.localStorage;
globalAny.requestAnimationFrame = raf;
globalAny.cancelAnimationFrame = caf;

Object.defineProperty(globalAny, 'navigator', {
  value: dom.window.navigator,
  configurable: true
});

if (require.extensions) {
  require.extensions['.css'] = () => undefined;
}
