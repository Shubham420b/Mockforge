import { loginInputSchema, registerInputSchema } from '@mockforge/shared';
import type { AuthResponse } from '@mockforge/shared';
import type { FastifyPluginAsync } from 'fastify';

import type { AuthService } from './auth.service';

export interface AuthRoutesOptions {
  authService: AuthService;
}

export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = (app, options) => {
  const { authService } = options;

  app.post('/auth/register', async (request, reply): Promise<AuthResponse> => {
    const input = registerInputSchema.parse(request.body);
    const user = await authService.register(input);
    const token = await reply.jwtSign({ sub: user.id, email: user.email });
    reply.code(201);
    return { token, user };
  });

  app.post('/auth/login', async (request, reply): Promise<AuthResponse> => {
    const input = loginInputSchema.parse(request.body);
    const user = await authService.login(input);
    const token = await reply.jwtSign({ sub: user.id, email: user.email });
    return { token, user };
  });

  app.get('/me', { preHandler: [app.authenticate] }, async (request, reply) => {
    const user = await authService.getUserById(request.user.sub);
    if (!user) {
      return reply.code(401).send({ error: 'Unauthorized', message: 'Account no longer exists' });
    }
    return { user };
  });

  return Promise.resolve();
};
