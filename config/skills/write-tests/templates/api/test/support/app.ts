import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';

// `customize` replaces what must not be real in a test: mail, payments, the clock
export const createTestApp = async (
  customize = (builder: TestingModuleBuilder) => builder,
) => {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  const moduleRef = await customize(builder).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  return app.init();
};
