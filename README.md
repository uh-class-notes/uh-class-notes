# Project Name

> Briefly describe the purpose of this project.

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- PostgreSQL

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `sample.env` to `.env` and set `DATABASE_URL`, `AUTH_SECRET`,
   `AUTH_URL`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD`.
3. Create the database named in `DATABASE_URL`.
4. Apply the database schema and generate the Prisma client:

   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Email verification

New accounts must verify their `@hawaii.edu` email before they can sign in.
Email is sent through a dedicated Gmail account. Enable 2-Step Verification on
that account, create a Google App Password, and set `GMAIL_USER` and
`GMAIL_APP_PASSWORD`. Set `AUTH_URL` to the public base URL of the deployed app.
Existing accounts are marked as verified by the email-verification migration.

For Vercel, add these environment variables in **Project Settings > Environment
Variables** and redeploy. App Passwords may not be available on some managed
Google accounts; see [Google's App Password instructions][google-app-passwords].

[google-app-passwords]: https://support.google.com/accounts/answer/185833

## Group notes

Group members can explicitly add their own notes to a study group. A group
displays only notes shared with it. Sharing a private note grants that group's
members access until the note is removed from the group. Apply the
`add_group_notes` database migration before deploying this feature.

## Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build the application |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run playwright` | Run Playwright tests (build first) |
| `npm run seed` | Create development accounts and import UH class data |
| `npm run import:classes` | Import class offerings and meeting schedules from the UH API |

Both import commands default to term `202710` and campus `MAN`. Set `UH_TERM`
and `UH_CAMPUS` to import another term or campus. Apply database migrations
before importing.

## Project Structure

- `src/app/` — application routes and layouts
- `src/components/` — shared UI components
- `src/lib/` — application services and utilities
- `prisma/` — database schema and migrations
- `tests/` — browser tests

## Configuration

See `sample.env` for the required environment variables. Replace all example values with values appropriate for your environment. Use a unique, securely generated secret for `AUTH_SECRET`.

## Contributing

Describe how to contribute, report issues, or propose changes.

## License

Specify the project's license.
