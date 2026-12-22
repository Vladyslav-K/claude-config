import path from 'node:path';
import {
  expect,
  test as base,
  type Page,
  type Request,
} from '@playwright/test';

interface MockResponse {
  status?: number;
  json?: unknown;
}

type MockHandler =
  MockResponse | ((request: Request) => MockResponse | Promise<MockResponse>);

interface Mock {
  method: string;
  pattern: RegExp;
  handler: MockHandler;
}

interface Fixtures {
  api: ApiMock;
  shot: (name: string) => Promise<void>;
}

// Same-origin requests under this prefix are API calls, cross-origin ones always are
const API_PREFIX = '/api/';

const toPattern = (pathname: string) => {
  const escaped = pathname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/:\w+/g, '[^/]+')}$`);
};

class ApiMock {
  readonly unmocked: string[] = [];
  private readonly mocks: Mock[] = [];
  private readonly received: Request[] = [];

  // `/items/:id` matches any id; the latest mock of the same path wins
  on(method: string, pathname: string, handler: MockHandler) {
    this.mocks.unshift({ method, pattern: toPattern(pathname), handler });
  }

  requests(method: string, pathname: string) {
    const pattern = toPattern(pathname);
    return this.received.filter(
      (request) =>
        request.method() === method &&
        pattern.test(new URL(request.url()).pathname),
    );
  }

  async install(page: Page, appOrigin: string) {
    const isApi = (url: URL) =>
      url.origin !== appOrigin || url.pathname.startsWith(API_PREFIX);

    await page.route(isApi, async (route) => {
      const request = route.request();
      if (!['fetch', 'xhr'].includes(request.resourceType())) {
        await route.continue();
        return;
      }

      const method = request.method();
      const { pathname } = new URL(request.url());
      this.received.push(request);

      const mock = this.mocks.find(
        (item) => item.method === method && item.pattern.test(pathname),
      );
      if (!mock) {
        this.unmocked.push(`${method} ${pathname}`);
        await route.fulfill({ status: 501, json: { message: 'Not mocked' } });
        return;
      }

      const { status = 200, json } =
        typeof mock.handler === 'function'
          ? await mock.handler(request)
          : mock.handler;
      await route.fulfill(json === undefined ? { status } : { status, json });
    });
  }
}

export const test = base.extend<Fixtures>({
  api: [
    async ({ page, baseURL }, provide) => {
      const api = new ApiMock();
      await api.install(page, new URL(baseURL ?? '').origin);
      await provide(api);
      expect(api.unmocked, 'API requests without a mock').toEqual([]);
    },
    { auto: true },
  ],
  shot: async ({ page }, provide, testInfo) => {
    const spec = path.basename(testInfo.file).replace(/\.spec\.tsx?$/, '');
    await provide(async (name) => {
      await page.screenshot({
        path: path.join(
          testInfo.project.outputDir,
          'screens',
          spec,
          `${name}.png`,
        ),
        fullPage: true,
        animations: 'disabled',
      });
    });
  },
});

export { expect };
