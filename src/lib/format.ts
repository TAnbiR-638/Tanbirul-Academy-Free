export const formatDate = (value?: string | null): string => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatDateTime = (value?: string | null): string => {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** "3 lessons" / "1 lesson" without pulling in an i18n library. */
export const plural = (count: number, singular: string, pluralForm?: string): string =>
  `${count} ${count === 1 ? singular : (pluralForm ?? `${singular}s`)}`;

/**
 * Lesson bodies are plain text, so paragraphs are split on blank lines rather
 * than rendered as HTML. Nothing user-written is ever injected as markup.
 */
export const toParagraphs = (text: string): string[] =>
  text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

/** Turns a YouTube watch/share link into its embeddable form. */
export const toEmbedUrl = (url: string): string | null => {
  try {
    const parsed = new URL(url);

    if (parsed.hostname === 'youtu.be') {
      return `https://www.youtube.com/embed${parsed.pathname}`;
    }
    if (/(^|\.)youtube\.com$/.test(parsed.hostname)) {
      const id = parsed.searchParams.get('v');
      if (id) return `https://www.youtube.com/embed/${id}`;
      if (parsed.pathname.startsWith('/embed/')) return url;
    }
    if (/(^|\.)vimeo\.com$/.test(parsed.hostname)) {
      return `https://player.vimeo.com/video${parsed.pathname}`;
    }
    return null;
  } catch {
    return null;
  }
};
