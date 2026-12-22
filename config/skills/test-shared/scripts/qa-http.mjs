// Runtime of the HTTP checks of the QA skills; the rules are in ../http.md.
// A scenario imports `scenario` from its copy in .project-meta/qa/_runtime/.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', 'host.docker.internal'];
const SECRET_KEY = /pass(word|wd)?|token|secret|authorization|cookie|api[-_]?key|otp/i;
const MAX_TEXT = 200;
const MAX_ITEMS = 5;
const MAX_LINE = 600;
const TIMEOUT = 10_000;

const isObject = (value) => value !== null && typeof value === 'object';

const clip = (value) => {
  if (typeof value === 'string') return value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ITEMS).map(clip);
    return value.length > MAX_ITEMS ? [...items, `… +${value.length - MAX_ITEMS} more`] : items;
  }
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clip(item)]));
  return value;
};

// Compares only the listed keys, so a check names what it is about and nothing else
const mismatches = (expected, actual, at) => {
  const wrong = [{ at, expected: String(expected), actual }];
  if (expected instanceof RegExp) {
    return expected.test(typeof actual === 'string' ? actual : JSON.stringify(actual)) ? [] : wrong;
  }
  if (typeof expected === 'function') return expected(actual) === true ? [] : wrong;
  if (Array.isArray(expected) && (!Array.isArray(actual) || actual.length !== expected.length)) {
    return [{ at, expected, actual }];
  }
  if (isObject(expected)) {
    if (!isObject(actual)) return [{ at, expected, actual }];
    return Object.entries(expected).flatMap(([key, item]) => mismatches(item, actual[key], `${at}.${key}`));
  }
  return Object.is(expected, actual) ? [] : wrong;
};

const readAccount = async (qaDir, id) => {
  const text = await readFile(path.join(qaDir, 'accounts.md'), 'utf8');
  const row = text
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) =>
      line
        .split(/(?<!\\)\|/)
        .slice(1, -1)
        .map((cell) => cell.trim().replaceAll('\\|', '|')),
    )
    .find((cells) => cells[0] === id && cells.length >= 6);
  if (!row) throw new Error(`no account "${id}" in accounts.md`);
  const [, role, login, password] = row.map((cell) => cell.replace(/^`(.*)`$/, '$1'));
  return { id, role, login, password };
};

export const scenario = async (options, body) => {
  const { base, dir, login, readonly = false, allowRemote = false } = options;
  const origin = new URL(base);
  if (!LOCAL_HOSTS.includes(origin.hostname) && !allowRemote) {
    throw new Error(`${origin.hostname} is not local: set allowRemote only with the user's ok`);
  }
  const qaDir = path.resolve(dir, '../..');
  const secrets = new Set();
  const sessions = new Map();
  const steps = [];

  // A shorter value ("1", "en") would mask unrelated text
  const addSecret = (value) => {
    if (typeof value !== 'string' || value.length < 4) return;
    secrets.add(value);
    // The two ways a value is written inside a URL: a space is %20 or +
    secrets.add(encodeURIComponent(value));
    secrets.add(new URLSearchParams({ v: value }).toString().slice(2));
  };
  // Runs before `clip`: a secret that is already cut is no longer recognised
  const hide = (value, key = '') => {
    if (SECRET_KEY.test(key) && ['string', 'number'].includes(typeof value)) return '***';
    if (typeof value === 'string') {
      return [...secrets].reduce((text, secret) => text.replaceAll(secret, '***'), value);
    }
    if (Array.isArray(value)) return value.map((item) => hide(item, key));
    if (isObject(value))
      return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, hide(item, name)]));
    return value;
  };
  const line = (value) => {
    const text = JSON.stringify(clip(value)) ?? '';
    return text.length > MAX_LINE ? `${text.slice(0, MAX_LINE)}…` : text;
  };

  const send = async ({ method = 'GET', path: pathname, query, headers = {}, body: payload }, session = {}) => {
    const url = new URL(base.replace(/\/$/, '') + pathname);
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value);
    const isJson = payload !== undefined && typeof payload !== 'string' && !(payload instanceof FormData);
    const started = performance.now();
    const response = await fetch(url, {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { ...(isJson && { 'content-type': 'application/json' }), ...session, ...headers },
      body: isJson ? JSON.stringify(payload) : payload,
    });
    const text = await response.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      // Not every response is JSON; the text itself is checked then
    }
    return {
      url,
      status: response.status,
      ms: Math.round(performance.now() - started),
      headers: Object.fromEntries(response.headers),
      cookies: response.headers.getSetCookie(),
      body: data,
    };
  };

  const sessionOf = async (id) => {
    if (sessions.has(id)) return sessions.get(id);
    const external = process.env[`QA_TOKEN_${id.toUpperCase().replaceAll('-', '_')}`];
    let session;
    if (external) {
      addSecret(external);
      session = { authorization: `Bearer ${external}` };
    } else {
      const account = await readAccount(qaDir, id);
      addSecret(account.password);
      const response = await send({ method: 'POST', path: login.path, body: login.body(account) });
      if (response.status >= 400) throw new Error(`login of "${id}" answered ${response.status}`);
      const token = login.token?.(response.body);
      const cookie = response.cookies.map((item) => item.split(';')[0]).join('; ');
      if (!token && !cookie) throw new Error(`login of "${id}" gave neither a token nor a cookie`);
      addSecret(token);
      for (const item of response.cookies) addSecret(item.split(';')[0].split('=').slice(1).join('='));
      session = token ? { authorization: `Bearer ${token}` } : { cookie };
    }
    sessions.set(id, session);
    return session;
  };

  const step = async (n, slug, { as, request, expect = {} }) => {
    const method = request.method ?? 'GET';
    if (/\/(undefined|null|NaN)(\/|$)/.test(request.path)) {
      throw new Error(`step ${n}: ${request.path} — an earlier step did not give the value`);
    }
    if (readonly && !['GET', 'HEAD', 'OPTIONS'].includes(method))
      throw new Error(`readonly run: ${method} ${request.path}`);
    const response = await send(request, as ? await sessionOf(as) : {});
    const diff = Object.entries(expect).flatMap(([key, item]) => mismatches(item, response[key], key));
    const number = String(n).padStart(2, '0');
    const sent = request.body instanceof FormData ? '[form data]' : hide(request.body);
    const received = hide(response.body);
    const target = hide(response.url.pathname + response.url.search);
    await writeFile(
      path.join(dir, 'http', `${number}-${slug}.json`),
      JSON.stringify(
        {
          request: { method, url: hide(response.url.href), as: as ?? null, headers: hide(request.headers), body: sent },
          response: { status: response.status, ms: response.ms, headers: hide(response.headers), body: received },
        },
        null,
        2,
      ),
    );
    steps.push({
      n,
      slug,
      ok: diff.length === 0,
      ...(diff.length > 0 && {
        mismatches: diff.map(({ at, expected, actual }) => ({
          at,
          expected: clip(hide(expected)),
          actual: clip(hide(actual, at)),
        })),
      }),
      request: `${method} ${target} · ${as ?? 'без входу'}${sent === undefined ? '' : ` · ${line(sent)}`}`,
      response: `${response.status} · ${response.ms} ms · ${line(received)}`,
    });
    return response;
  };

  await mkdir(path.join(dir, 'http'), { recursive: true });
  let error;
  try {
    await body({ step });
  } catch (caught) {
    error = hide(`${caught.message}${caught.cause?.code ? ` (${caught.cause.code})` : ''}`);
  }
  console.log(JSON.stringify({ steps, ...(error && { error }) }, null, 1));
  if (error || steps.some((item) => !item.ok)) process.exitCode = 1;
};
