import { jest } from '@jest/globals';
import { INestApplication, VersioningType } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import request from 'supertest';
import { UserController } from './users.controller';
import { UsersService } from '../services/users.service';

describe('Users admin route authorization', () => {
  let app: INestApplication;
  let role: 'user' | 'admin' | 'sys-admin' | undefined;
  const service = {
    create: jest
      .fn<() => Promise<{ username: string }>>()
      .mockResolvedValue({ username: 'synthetic' }),
    getAdminDisplayRoles: jest
      .fn<() => Promise<unknown[]>>()
      .mockResolvedValue([]),
    getAdminDisplayDetail: jest
      .fn<(id: number) => Promise<null>>()
      .mockResolvedValue(null),
  };

  beforeAll(async () => {
    const auth = {
      api: {
        getSession: () => Promise.resolve(role ? { user: { role } } : null),
      },
      options: {},
    } as Parameters<typeof AuthModule.forRoot>[0]['auth'];
    const module = await Test.createTestingModule({
      imports: [AuthModule.forRoot({ auth, disableControllers: true })],
      controllers: [UserController],
      providers: [{ provide: UsersService, useValue: service }],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('rejects signed-in members before invoking admin operations', async () => {
    role = 'user';
    const api = request(app.getHttpServer());
    await api.get('/api/v1/users/admin-roles').expect(403);
    await api.get('/api/v1/users/1/admin-detail').expect(403);
    await api.post('/api/v1/users').expect(403);
    expect(service.getAdminDisplayRoles).not.toHaveBeenCalled();
    expect(service.getAdminDisplayDetail).not.toHaveBeenCalled();
    expect(service.create).not.toHaveBeenCalled();
  });

  it.each(['admin', 'sys-admin'] as const)(
    'allows a %s to reach the admin handlers',
    async (adminRole) => {
      role = adminRole;
      const api = request(app.getHttpServer());
      await api.get('/api/v1/users/admin-roles').expect(200);
      await api.get('/api/v1/users/1/admin-detail').expect(200);
      await api
        .post('/api/v1/users')
        .send({ username: 'synthetic' })
        .expect(201);
      expect(service.create).toHaveBeenCalledTimes(1);
      expect(service.getAdminDisplayRoles).toHaveBeenCalledTimes(1);
      expect(service.getAdminDisplayDetail).toHaveBeenCalledWith(1);
    },
  );
});
