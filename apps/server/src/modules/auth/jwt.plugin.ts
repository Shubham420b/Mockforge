import jwt from '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';

const TOKEN_TTL = '7d';

export interface JwtPluginOptions {
  secret: string;
}

interface TokenPayload {
  sub: string;
  email: string;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: TokenPayload;
    user: TokenPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export const jwtPlugin = fp<JwtPluginOptions>(async (app, options) => {
  await app.register(jwt, {
    secret: options.secret,
    sign: { expiresIn: TOKEN_TTL },
  });

  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      await reply.code(401).send({ error: 'Unauthorized', message: 'Missing or invalid token' });
    }
  });
});
