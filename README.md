# Full-Stack Authentication

The backend, under `server/`, uses Express, Passport and Mongoose, and runs on port 3090. The frontend, under `client/`, uses TypeScript, React and Redux, and runs on port 3000. As `bcrypt` will ignore any bytes beyond the first 72 bytes of a UTF-8 string when generating a hash, both signup and login will fail with status 422 if given a password more than 72 bytes long. Also, the app will fail to start in production if `JWT_SECRET` is less than 32 characters.

![Full-stack Passport JWT authentication flow](docs/architecture.svg)

## Running without a local Mongo daemon

If you want to run the UI locally and don't have Mongo running, you can either set `MONGODB_URI=memory` and run the full Express server, or run `npm run mock-server` from within `client/`. This runs a simple static mock of the API on port 3090.

Copy `.env.example` to `.env`, run `npm run install:all` to install dependencies for both server and client, then `npm test` to run all tests:

```bash
cp .env.example .env
npm run install:all
npm test
MONGODB_URI=memory npm run start:server
```

In a second terminal, `npm run start:client` starts the React dev server on `:3000`.
