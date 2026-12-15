import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { SiteHeader } from '@frontend/components/site-header';
import { SiteFooter } from '@frontend/components/site-footer';
import { ThemeProvider } from '@frontend/components/theme-provider';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Tanbirul Academy',
    template: '%s · Tanbirul Academy',
  },
  description:
    'Tanbirul Academy is a premium learning management system. Master courses, ace quizzes, and track your progress.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <SiteHeader />
          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10">{children}</main>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
