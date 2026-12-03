async (page) => {
  const BASE_LOADERS = [
    '[aria-busy="true"]',
    '[role="progressbar"]:not([aria-valuenow])',
    '.animate-spin',
    '[data-slot="skeleton"]',
    '[class*="skeleton" i]',
    '[class*="spinner" i]',
    '[class*="loader" i]',
  ];
  const MAX_TEXT = 200;
  const MAX_ITEMS = 15;
  const STOP = Symbol('stop');

  // Scenario scripts run in their own vm context, so `instanceof RegExp` fails across contexts.
  const isRegExp = (value) => Object.prototype.toString.call(value) === '[object RegExp]';
  const clip = (value, depth = 0) => {
    if (typeof value === 'string') {
      return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}… (+${value.length - MAX_TEXT} chars)` : value;
    }
    if (typeof value === 'function' || isRegExp(value)) return clip(String(value), depth);
    if (Array.isArray(value)) {
      const items = value.slice(0, MAX_ITEMS).map((item) => clip(item, depth + 1));
      return value.length > MAX_ITEMS ? [...items, `… +${value.length - MAX_ITEMS} more`] : items;
    }
    if (value && typeof value === 'object') {
      if (depth > 4) return '[nested object]';
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clip(item, depth + 1)]));
    }
    return value;
  };
  const matches = (expected, actual) => {
    if (isRegExp(expected)) return expected.test(typeof actual === 'string' ? actual : JSON.stringify(actual));
    if (typeof expected === 'function') return expected(actual) === true;
    return JSON.stringify(expected) === JSON.stringify(actual);
  };

  // Infinite animations (spinners, pulsing dots) never finish, so only finite ones are awaited.
  const animationsDone = () =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity);
  // UI libraries often start an enter transition one or two frames after mount.
  const nextFrames = () =>
    page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const showCursor = () =>
    page.screencast.showActions({ cursor: 'pointer', duration: 0, style: { title: 'display: none' } });

  const scenario = async (options, body) => {
    const { dir, prefix = '', loaders = [], ignore = '', continueOnError = false, track = [] } = options;
    const steps = [];
    const errors = new Map();
    const mutations = [];
    const note = (line) => errors.set(line, (errors.get(line) ?? 0) + 1);
    const listeners = [
      ['console', (m) => m.type() === 'error' && note(`console: ${m.text()}`)],
      ['pageerror', (e) => note(`pageerror: ${e.message}`)],
      ['response', (r) => r.status() >= 400 && note(`${r.status()} ${r.request().method()} ${r.url()}`)],
    ];
    if (track.includes('requestfailed')) {
      listeners.push([
        'requestfailed',
        (r) => {
          const failure = r.failure()?.errorText ?? '';
          if (!failure.includes('ERR_ABORTED')) note(`failed: ${r.method()} ${r.url()} ${failure}`);
        },
      ]);
    }
    if (track.includes('mutations')) {
      listeners.push([
        'request',
        (r) => !['GET', 'HEAD', 'OPTIONS'].includes(r.method()) && mutations.push(`${r.method()} ${r.url()}`),
      ]);
    }
    for (const [event, handler] of listeners) page.on(event, handler);

    let loaderLocator = page.locator([...BASE_LOADERS, ...loaders].join(', '));
    if (ignore) loaderLocator = loaderLocator.and(page.locator(`:not(${ignore})`));
    loaderLocator = loaderLocator.filter({ visible: true });
    const settle = async () => {
      const pending = [];
      await nextFrames();
      const loaded = await loaderLocator
        .first()
        .waitFor({ state: 'hidden', timeout: 10000 })
        .then(
          () => true,
          () => false,
        );
      if (!loaded) {
        pending.push(
          ...(await loaderLocator.evaluateAll((els) =>
            els.map((e) => `loader <${e.tagName.toLowerCase()} class="${e.getAttribute('class') ?? ''}">`),
          )),
        );
      }
      await nextFrames();
      const animated = await page.waitForFunction(animationsDone, null, { timeout: 5000 }).then(
        () => true,
        () => false,
      );
      if (!animated) pending.push('finite animations still running');
      return pending;
    };

    // Keyboard and form actions do not move the arrow, so their target gets a frame on the step's screenshot.
    let target = null;
    let frame = null;
    const mark = (locator) => {
      target = locator;
    };
    const drawFrame = async () => {
      if (!target || !(await target.count())) return;
      const b = await target
        .first()
        .boundingBox({ timeout: 1000 })
        .catch(() => null);
      if (!b) return;
      frame = await page.screencast.showOverlay(
        `<div style="position:absolute;left:${b.x - 4}px;top:${b.y - 4}px;width:${b.width + 8}px;height:${b.height + 8}px;outline:3px solid #e11d48;border-radius:4px"></div>`,
      );
    };

    const shotName = (n, slug) => `${prefix}${String(n).padStart(2, '0')}-${slug}.png`;
    const result = (n, shot, actual, expect, pending) => {
      const out = { n, shot };
      if (pending.length) out.pending = pending;
      if (!expect) return { ...out, url: page.url(), actual: clip(actual) };
      const mismatch = {};
      for (const [key, expected] of Object.entries(expect)) {
        if (!matches(expected, actual?.[key])) {
          mismatch[key] = { expected: clip(expected), actual: clip(actual?.[key]) ?? null };
        }
      }
      return Object.keys(mismatch).length ? { ...out, ok: false, url: page.url(), mismatch } : { ...out, ok: true };
    };

    let current = 0;
    const step = async (n, slug, { act, read = async () => ({}), expect, fullPage = false, clean = false }) => {
      current = n;
      // The arrow comes back only when this step clicks or hovers, so it never points at an earlier step's target.
      await page.screencast.hideActions();
      if (!clean) await showCursor();
      await frame?.dispose();
      frame = null;
      target = null;
      try {
        await act();
        const pending = await settle();
        const actual = await read();
        if (!clean) await drawFrame();
        const shot = shotName(n, slug);
        await page.screenshot({ path: `${dir}/${shot}`, animations: 'disabled', fullPage });
        steps.push(result(n, shot, actual, expect, pending));
      } catch (e) {
        const shot = shotName(n, `${slug}-fail`);
        await page.screenshot({ path: `${dir}/${shot}`, animations: 'disabled' }).catch(() => {});
        steps.push({ n, url: page.url(), error: clip(String(e?.message ?? e).split('\n')[0]), shot });
        if (!continueOnError) throw STOP;
      }
    };

    try {
      await body({ step, mark });
    } catch (e) {
      if (e !== STOP) steps.push({ n: current, url: page.url(), error: clip(String(e?.message ?? e).split('\n')[0]) });
    } finally {
      await frame?.dispose().catch(() => {});
      await page.screencast.hideActions().catch(() => {});
      for (const [event, handler] of listeners) page.off(event, handler);
    }

    const out = { steps };
    if (errors.size) {
      const lines = [...errors].map(([line, count]) => clip(count > 1 ? `${line} (×${count})` : line));
      out.errors =
        lines.length > MAX_ITEMS ? [...lines.slice(0, MAX_ITEMS), `… +${lines.length - MAX_ITEMS} more`] : lines;
    }
    if (mutations.length) out.mutations = clip(mutations);
    return out;
  };

  // `page` is the same object in every browser_run_code_unsafe call of a tab, so the runtime lives on it.
  page.__qa = { scenario };
  return 'qa runtime installed';
}
