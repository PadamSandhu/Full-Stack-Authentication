# Full-Stack Authentication

Back end implemented with Express, Passport and MongoDB issuing JWTs; front end implemented in TypeScript, React and Redux. Also includes a simple API returning static responses, for testing purposes. Passwords longer than 72 bytes will cause a 422 error, instead of being silently truncated. In production, the application will fail to start if no 32-character secret is specified to sign JWTs.

## Quick Start

```bash
cp .env.example .env
npm run install:all
npm test
MONGODB_URI=memory npm run start:server
```

## Scripts

| Script | Command |
| --- | --- |
| `npm run install:all` | `npm --prefix server install && npm --prefix client install` |
| `npm test` | `npm --prefix server test && npm --prefix client test` |
| `npm run test:server` | `npm --prefix server test` |
| `npm run test:client` | `npm --prefix client test` |
| `npm run start:server` | `npm --prefix server start` |
| `npm run dev:server` | `npm --prefix server run dev` |
| `npm run start:client` | `npm --prefix client start` |
| `npm run build:client` | `npm --prefix client run build` |
| `npm run mock-server` | `npm --prefix client run mock-server` |

## Environment

```ini
NODE_ENV=development
PORT=3090
MONGODB_URI=mongodb://localhost:27017/auth
JWT_SECRET=replace-with-at-least-32-random-bytes-in-production
JWT_EXPIRES_IN=1h
JWT_ISSUER=full-stack-auth
BCRYPT_ROUNDS=10
CORS_ORIGIN=http://localhost:3000

REACT_APP_API_URL=http://localhost:3090
MOCK_API_PORT=3090
```

## License

MIT
