import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer style={{ background: '#030a09', borderTop: '1px solid rgba(20,184,166,0.15)' }}>
      {/* Main footer columns */}
      <div className="mx-auto max-w-7xl px-5 py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {/* Brand */}
          <div className="lg:col-span-1">
            <Link href="/" className="flex items-center gap-2.5">
              <span
                className="grid h-9 w-9 place-items-center rounded-xl text-sm font-bold text-white"
                style={{
                  background: 'linear-gradient(135deg, #14b8a6, #0d9488)',
                  boxShadow: '0 0 16px rgba(20,184,166,0.35)',
                }}
              >
                TA
              </span>
              <span style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#f0fdfa', fontWeight: 600 }}>
                Tanbirul <span style={{ color: '#2dd4bf' }}>Academy</span>
              </span>
            </Link>
            <p className="mt-4 text-sm leading-relaxed" style={{ color: 'rgba(240,253,250,0.5)' }}>
              A premium learning management platform for structured courses, live lessons, quizzes, and progress tracking.
            </p>
            {/* Social icons */}
            <div className="mt-5 flex gap-3">
              {[
                { label: 'YouTube', icon: '▶', href: '#' },
                { label: 'Discord', icon: '◈', href: '#' },
                { label: 'Facebook', icon: 'f', href: '#' },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  aria-label={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold transition-all duration-200"
                  style={{
                    background: 'rgba(20,184,166,0.1)',
                    border: '1px solid rgba(20,184,166,0.2)',
                    color: '#5eead4',
                  }}
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Courses */}
          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest" style={{ color: '#5eead4' }}>
              Courses
            </h3>
            <ul className="space-y-2.5 text-sm" style={{ color: 'rgba(240,253,250,0.55)' }}>
              {[
                { label: 'Browse All Courses', href: '/courses' },
                { label: 'My Courses', href: '/my-courses' },
                { label: 'My Results', href: '/my-results' },
                { label: 'Blog', href: '/blog' },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors duration-200 hover:text-brand-400">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Platform */}
          <div>
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest" style={{ color: '#5eead4' }}>
              Platform
            </h3>
            <ul className="space-y-2.5 text-sm" style={{ color: 'rgba(240,253,250,0.55)' }}>
              {[
                { label: 'Dashboard', href: '/dashboard' },
                { label: 'Register', href: '/register' },
                { label: 'Log In', href: '/login' },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors duration-200 hover:text-brand-400">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>

      {/* Bottom bar */}
      <div style={{ borderTop: '1px solid rgba(20,184,166,0.08)' }}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs" style={{ color: 'rgba(240,253,250,0.35)' }}>
          <p>© {new Date().getFullYear()} Tanbirul Academy. All rights reserved.</p>
          <nav aria-label="Footer" className="flex gap-5">
            <Link href="/courses" className="transition-colors hover:text-brand-400">Courses</Link>
            <Link href="/blog" className="transition-colors hover:text-brand-400">Blog</Link>
            <Link href="/register" className="transition-colors hover:text-brand-400">Register</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

