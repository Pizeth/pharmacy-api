import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { AuthGuard } from '@thallesp/nestjs-better-auth';
import request from 'supertest';
import { AccountsModule } from '../accounts.module';
import { AccountService } from '../services/account.service';
const trustedOrigin = 'https://hr.example.test';

beforeEach(() => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    CORS_ORIGINS: 'https://asus-hr.example.test, https://hr.example.test',
  });
});

afterEach(() => jest.restoreAllMocks());

it('routes an officer claim using the authenticated user ID', async () => {
  const linkEmployeeId = jest.fn(() => Promise.resolve({ success: true }));
  const module = await Test.createTestingModule({ imports: [AccountsModule] })
    .overrideProvider(AccountService)
    .useValue({ linkEmployeeId })
    .overrideGuard(AuthGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api');
  app.use((req: { session?: object }, _res: unknown, next: () => void) => {
    req.session = { user: { id: '42' } };
    next();
  });
  try {
    await app.init();
    await request(app.getHttpServer())
      .post('/api/account/link-employee')
      .set('Origin', trustedOrigin)
      .send({
        officialId: '0123456789',
        activationCode: '0123456789abcdef0123456789abcdef',
        userId: 999,
      })
      .expect(201, { success: true });
    expect(linkEmployeeId).toHaveBeenCalledWith(
      42,
      '0123456789',
      '0123456789abcdef0123456789abcdef',
    );
  } finally {
    await app.close();
  }
});

it('rejects an officer claim when the controller authentication guard denies access', async () => {
  const linkEmployeeId = jest.fn();
  const module = await Test.createTestingModule({ imports: [AccountsModule] })
    .overrideProvider(AccountService)
    .useValue({ linkEmployeeId })
    .overrideGuard(AuthGuard)
    .useValue({ canActivate: () => false })
    .compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api');
  try {
    await app.init();
    await request(app.getHttpServer())
      .post('/api/account/link-employee')
      .set('Origin', trustedOrigin)
      .send({
        officialId: '0123456789',
        activationCode: '0123456789abcdef0123456789abcdef',
      })
      .expect(403);
    expect(linkEmployeeId).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});

it.each([undefined, 'null', 'https://untrusted.example.test'])(
  'rejects an authenticated officer claim from origin %s',
  async (origin) => {
    const linkEmployeeId = jest.fn();
    const module = await Test.createTestingModule({ imports: [AccountsModule] })
      .overrideProvider(AccountService)
      .useValue({ linkEmployeeId })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.use((req: { session?: object }, _res: unknown, next: () => void) => {
      req.session = { user: { id: '42' } };
      next();
    });
    try {
      await app.init();
      const claim = request(app.getHttpServer()).post(
        '/api/account/link-employee',
      );
      if (origin) claim.set('Origin', origin);
      await claim
        .send({
          officialId: '0123456789',
          activationCode: '0123456789abcdef0123456789abcdef',
        })
        .expect(403);
      expect(linkEmployeeId).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  },
);
