# Pharmacy API

NestJS and TypeScript backend for the [Pharmacy Client](https://github.com/Pizeth/pharmacy-client). It serves the Razeth HR portal and its administration tools.

- Better Auth sessions and CASL authorization.
- Document tracking, workflow history, and attachments.
- Administration APIs for users, roles, translation keys, and social providers.
- PostgreSQL persistence through Prisma and server-side queries for admin tables.

## Local development

Use Node.js 22, npm, and a development PostgreSQL database. Set `DATABASE_URL` for the API and `DIRECT_URL` for schema migrations, `BETTER_AUTH_SECRET` for session signing, `BETTER_AUTH_URL` to the API origin, and `FRONTEND_URL` to the permitted client origin. Configure any additional integrations required by the feature you are developing through your local environment or secret manager. Razeth uses Infisical to supply environment-specific secrets locally and to synchronize the production Northflank environment. The root and development-local environment files are intentionally ignored by Git. Use the authorized Infisical project or local environment files to provide the required settings. The [.env.example](.env.example) file documents configuration names with sensitive values left empty.

```sh
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

The API defaults to port 3000. Point the client at `http://localhost:3000` and allow `http://localhost:8080` as the frontend origin. Run migrations against your development database.

Run `npm test` for the unit suite and `npm run build` for a production build. Read [AGENTS.md](AGENTS.md) for contribution and deployment rules.

## Officer activation codes

After deploying the activation-code migration, an authorized operator with access to the correct Infisical database environment can issue a code for an existing unlinked officer profile:

```sh
infisical run --env=dev -- npm run db:issue-officer-code -- <10-digit-officer-id>
```

Select the intended Infisical environment and confirm the database target before running the command. The command prints one randomly generated 128-bit code that expires after 24 hours. Only its SHA-256 hash is stored. Deliver the code privately to the officer after verifying their identity; keep it out of Git, chat and shared logs. A profile already linked to an account is ineligible. An existing unexpired code must be explicitly replaced using the `--replace` flag, which invalidates the old code.

## License

The project source code is available under the [MIT License](LICENSE). Third-party components and assets retain their respective licenses.
