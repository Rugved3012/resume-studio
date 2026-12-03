import DOMPurify from 'dompurify';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'a', 'ul', 'ol', 'li'];
const ALLOWED_ATTR = ['href'];

let hooksInstalled = false;

function installHooks(): void {
  if (hooksInstalled) return;
  hooksInstalled = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (!/^(https?:|mailto:|tel:)/i.test(href)) {
        if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(href)) node.setAttribute('href', `https://${href}`);
        else node.removeAttribute('href');
      }
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  });
}

/**
 * Sanitizes rich text down to the resume's allowed inline/list vocabulary and
 * normalizes browser-specific contentEditable artifacts (div → p, b → strong, …).
 */
export function sanitizeRichText(dirty: string): string {
  installHooks();
  const normalized = dirty
    .replace(/<div><br\s*\/?><\/div>/gi, '<br>')
    .replace(/<div([^>]*)>/gi, '<p>')
    .replace(/<\/div>/gi, '</p>')
    .replace(/<span[^>]*font-weight:\s*(bold|[6-9]00)[^>]*>(.*?)<\/span>/gi, '<strong>$2</strong>')
    .replace(/<span[^>]*font-style:\s*italic[^>]*>(.*?)<\/span>/gi, '<em>$1</em>');
  const clean = DOMPurify.sanitize(normalized, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: [...ALLOWED_ATTR, 'target', 'rel'],
    KEEP_CONTENT: true,
  });
  return clean
    .replace(/<b>/gi, '<strong>')
    .replace(/<\/b>/gi, '</strong>')
    .replace(/<i>/gi, '<em>')
    .replace(/<\/i>/gi, '</em>')
    .replace(/<p>\s*<\/p>/gi, '')
    .replace(/(<br>\s*)+$/i, '')
    .trim();
}

/** True when the HTML contains no visible text. */
export function isRichTextEmpty(html: string): boolean {
  return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim().length === 0;
}
