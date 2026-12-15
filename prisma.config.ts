import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'backend/prisma/schema.prisma',
  migrations: { path: 'backend/prisma/migrations', seed: 'tsx backend/prisma/seed.ts' },
  // Migrations need a direct connection; the app itself uses the pooled one.
  // `prisma generate` needs neither, so a missing value is not an error here.
  datasource: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '' },
});
