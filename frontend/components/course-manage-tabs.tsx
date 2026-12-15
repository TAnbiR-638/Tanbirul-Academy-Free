'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Tabs shared by the pages of one course in the staff area. */
export function CourseManageTabs({ courseId }: { courseId: string }) {
  const pathname = usePathname();
  const base = `/manage/courses/${courseId}`;

  const tabs = [
    { href: base, label: 'Content' },
    { href: `${base}/quiz`, label: 'Quiz' },
    { href: `${base}/grading`, label: 'Grading' },
    { href: `${base}/students`, label: 'Students' },
  ];

  return (
    <nav className="mb-8 flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/50 p-1" aria-label="Course sections">
      {tabs.map((tab) => {
        const active = pathname === tab.href;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
              active ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
