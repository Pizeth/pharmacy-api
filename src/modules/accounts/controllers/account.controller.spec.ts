import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { AuthGuard } from '@thallesp/nestjs-better-auth';
import request from 'supertest';
import { AccountsModule } from '../accounts.module';
import { AccountService } from '../services/account.service';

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
