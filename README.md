# Tanbirul Academy

Live site: https://tanbirul-academy.vercel.app

A learning platform: courses, lessons with video, progress tracking, quizzes (multiple choice and
written), a blog and an admin panel, for four roles.

One Next.js app holds the pages and the API. It runs on free plans only:

| Part | Service | Free plan |
|---|---|---|
| Pages and API | Vercel (Hobby) | Non-commercial use only |
| Database | Neon Postgres | 1 GB; sleeps after 5 idle minutes and wakes on the next visit |
| Course cover images | Cloudinary | 25 credits a month |

Free plans can change, so make a [backup](#backup) now and then.

## Run it on your computer

Needs Node 20.19 or newer, and Docker.

```bash
npm install
cp .env.example .env        # then fill in JWT_SECRET and SEED_ADMIN_PASSWORD
docker compose up -d        # Postgres on port 5434, mail inbox on http://localhost:8026
npm run db:migrate          # creates the tables
npm run db:seed             # first admin, plus demo content if SEED_DEMO_DATA=true
npm run dev                 # http://localhost:3000
```

## Put it online

1. **Neon** (neon.com): create a project in the region **AWS Singapore**. Under *Connect*, copy two
   connection strings: the **pooled** one (`-pooler` in the host name) and the direct one.
2. **Cloudinary** (cloudinary.com): copy the *API environment variable* from *API Keys*. It looks
   like `cloudinary://<key>:<secret>@<cloud name>`.
3. **GitHub**: push this folder to its own repository.
4. **Vercel** (vercel.com): *Add New > Project*, pick the repository, and add the variables below
   before the first deployment.

| Variable | Value |
|---|---|
| `DATABASE_URL` | Neon's pooled connection string |
| `DATABASE_URL_UNPOOLED` | Neon's direct connection string |
| `JWT_SECRET` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `CLOUDINARY_URL` | From step 2 |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | The first admin account. Choose a strong password |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `EMAIL_FROM` | Your mail account, for password-reset emails |

For Gmail: `smtp.gmail.com`, port `465`, your address, and an
[app password](https://support.google.com/accounts/answer/185833). Without these, everything works
except the reset email.

Every push to GitHub deploys again. A deployment creates or updates the tables and adds the first
admin if there is none; it never changes existing data. `vercel.json` runs the app in Singapore, next
to the database. If you choose another Neon region, change `regions` there too.

## Bring the data from the Strapi version

Do this **before the first deployment**, because the import only runs on an empty database. Start the
old database, put the two Neon strings, `CLOUDINARY_URL` and a new `SEED_ADMIN_PASSWORD` in `.env`, and:

```bash
npm run db:migrate
npm run db:import
```

Accounts keep their passwords, and courses, lessons and posts keep their addresses. The old database is
only read. The import lists every account whose password is one of the published demo passwords: delete
those in the admin panel before sharing the link.

## Backup

```bash
docker run --rm -v "${PWD}:/backup" postgres:18-alpine pg_dump "<direct connection string>" --no-owner -f /backup/academy.sql
```

To restore into an empty database:

```bash
docker run --rm -v "${PWD}:/backup" postgres:18-alpine psql "<direct connection string>" -f /backup/academy.sql
```

The file contains personal data and password hashes. Keep it private; git ignores `*.sql` outside
`prisma/migrations`. Images stay in Cloudinary and are not part of it.

## Who can do what

| | Admin | Content Manager | Instructor | Student |
|---|---|---|---|---|
| Create, edit, delete courses, lessons, quizzes | All | All | Own | - |
| See student progress, mark written answers | All | All | Own courses | - |
| Write blog posts | All | Own | - | - |
| Enroll, complete lessons, take quizzes | - | - | - | Yes |
| Manage users and roles, see statistics | Yes | - | - | - |

Visitors can read the course catalogue and published posts, and sign up as Student. Only an Admin
can give the other three roles.

Each request is checked twice on the server: the role in `src/server/router.ts`, then ownership in the
handler. Pages also hide what a role cannot use, but that is only for convenience.

## Where things are

```
prisma/
  schema.prisma          the data model
  migrations/            the SQL that creates it
  seed.ts                first admin and demo content
  import-from-strapi.ts  one-time import of the old data
src/
  app/                   pages, plus /api and /uploads
  actions/               what forms do when submitted
  components/            buttons, forms, editors
  lib/                   code shared by pages: API client, session, types
  server/                the backend
    router.ts            every API route and the roles allowed to use it
    handlers/            what each route does
    dto.ts               exactly which fields a response contains
    grading.ts           quiz scores
scripts/                 tests
```

To look at or edit the data directly: `npm run db:studio`. After changing `schema.prisma`:
`npx prisma migrate dev --name <what-changed>`.

## Tests

With the app and Docker running, and the admin from `.env` in the database:

```bash
API_URL=http://localhost:3000/api SITE_URL=http://localhost:3000 ADMIN_PASSWORD=<SEED_ADMIN_PASSWORD> npm test
```

74 API tests and 27 page tests. They create their own accounts and courses and delete them afterwards.

## Limits worth knowing

- Covers: PNG, JPG or WebP up to 2 MB, one per course; the old file is deleted when it is replaced.
- Sign-in and password reset: 10 tries a minute per visitor.
- A sign-in lasts 7 days. A reset link works once, for one hour.
