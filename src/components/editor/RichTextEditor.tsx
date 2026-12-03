import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Bold, Italic, Link2, List, ListOrdered, RemoveFormatting, Underline } from 'lucide-react';
import { cn } from '@/lib/cn';
import { sanitizeRichText } from '@/lib/html';

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** Single-line mode: Enter calls onEnter instead of inserting a paragraph; lists disabled. */
  singleLine?: boolean;
  onEnter?: () => void;
  /** Called when Backspace is pressed in an empty editor (bullet removal). */
  onBackspaceEmpty?: () => void;
  autoFocus?: boolean;
  className?: string;
  minHeight?: number;
  ariaLabel?: string;
}

type Command = 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList' | 'removeFormat';

/**
 * Lightweight contentEditable rich-text field. Formatting is applied with native editing commands
 * (keeps undo-in-field behaviour) and every change is sanitized down to the resume's allowed
 * vocabulary before it reaches the store.
 */
export function RichTextEditor({ value, onChange, placeholder, singleLine, onEnter, onBackspaceEmpty, autoFocus, className, minHeight, ariaLabel }: RichTextEditorProps) {
  const ref = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef<string>(value);
  const savedRange = useRef<Range | null>(null);
  const [focused, setFocused] = useState(false);
  const [linkMode, setLinkMode] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [active, setActive] = useState<Record<string, boolean>>({});

  // Sync external value (undo/redo, AI rewrites) without clobbering the caret during typing.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (value !== lastEmitted.current || el.innerHTML === '') {
      if (el.innerHTML !== value) el.innerHTML = value;
      lastEmitted.current = value;
    }
  }, [value]);

  useEffect(() => {
    if (!autoFocus || !ref.current) return;
    const el = ref.current;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [autoFocus]);

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    const clean = sanitizeRichText(el.innerHTML);
    if (clean !== lastEmitted.current) {
      lastEmitted.current = clean;
      onChange(clean);
    }
  };

  const refreshActive = () => {
    try {
      setActive({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        insertUnorderedList: document.queryCommandState('insertUnorderedList'),
        insertOrderedList: document.queryCommandState('insertOrderedList'),
      });
    } catch {
      setActive({});
    }
  };

  const exec = (cmd: Command) => {
    ref.current?.focus();
    document.execCommand(cmd, false);
    emit();
    refreshActive();
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && ref.current?.contains(sel.anchorNode)) savedRange.current = sel.getRangeAt(0).cloneRange();
  };

  const openLink = () => {
    saveSelection();
    const anchor = window.getSelection()?.anchorNode?.parentElement?.closest('a');
    setLinkUrl(anchor?.getAttribute('href') ?? '');
    setLinkMode(true);
  };

  const applyLink = () => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (savedRange.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    const url = linkUrl.trim();
    if (!url) document.execCommand('unlink', false);
    else {
      const href = /^(https?:|mailto:|tel:)/i.test(url) ? url : `https://${url}`;
      if (sel && sel.isCollapsed) document.execCommand('insertHTML', false, `<a href="${href.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>`);
      else document.execCommand('createLink', false, href);
    }
    setLinkMode(false);
    setLinkUrl('');
    emit();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openLink();
      return;
    }
    if (singleLine && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onEnter?.();
      return;
    }
    if (e.key === 'Backspace' && onBackspaceEmpty && (ref.current?.textContent ?? '').length === 0) {
      e.preventDefault();
      onBackspaceEmpty();
    }
  };

  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    const normalized = singleLine ? text.replace(/\s*\n\s*/g, ' ').replace(/^[•\-–*]\s*/, '') : text;
    document.execCommand('insertText', false, normalized);
    emit();
  };

  const tools: Array<{ cmd: Command; icon: JSX.Element; label: string; multiline?: boolean }> = [
    { cmd: 'bold', icon: <Bold className="h-3.5 w-3.5" />, label: 'Bold (Ctrl+B)' },
    { cmd: 'italic', icon: <Italic className="h-3.5 w-3.5" />, label: 'Italic (Ctrl+I)' },
    { cmd: 'underline', icon: <Underline className="h-3.5 w-3.5" />, label: 'Underline (Ctrl+U)' },
    { cmd: 'insertUnorderedList', icon: <List className="h-3.5 w-3.5" />, label: 'Bulleted list', multiline: true },
    { cmd: 'insertOrderedList', icon: <ListOrdered className="h-3.5 w-3.5" />, label: 'Numbered list', multiline: true },
  ];

  return (
    <div
      className={cn(
        'group/rte rounded-md border bg-white transition dark:bg-zinc-900',
        focused ? 'border-brand-500 ring-2 ring-brand-500/20' : 'border-zinc-200 dark:border-zinc-800',
        className,
      )}
    >
      <div
        ref={ref}
        role="textbox"
        aria-multiline={!singleLine}
        aria-label={ariaLabel ?? placeholder}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        className="rte-content px-2.5 py-1.5 text-sm leading-relaxed text-zinc-900 outline-none dark:text-zinc-100"
        style={{ minHeight }}
        onInput={emit}
        onKeyDown={onKeyDown}
        onKeyUp={refreshActive}
        onMouseUp={refreshActive}
        onPaste={onPaste}
        onFocus={() => {
          setFocused(true);
          refreshActive();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) setFocused(false);
          emit();
        }}
      />
      {(focused || linkMode) && (
        <div className="flex items-center gap-0.5 border-t border-zinc-100 px-1 py-0.5 dark:border-zinc-800" onMouseDown={(e) => e.target instanceof HTMLInputElement || e.preventDefault()}>
          {linkMode ? (
            <form
              className="flex w-full items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                applyLink();
              }}
            >
              <Link2 className="ml-1 h-3.5 w-3.5 text-zinc-400" />
              <input
                autoFocus
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setLinkMode(false)}
                placeholder="https://… (empty removes link)"
                className="h-6 flex-1 bg-transparent text-xs outline-none"
              />
              <button type="submit" className="rounded px-2 py-0.5 text-[11px] font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10">
                Apply
              </button>
            </form>
          ) : (
            <>
              {tools
                .filter((t) => !(singleLine && t.multiline))
                .map((t) => (
                  <button
                    key={t.cmd}
                    type="button"
                    title={t.label}
                    aria-label={t.label}
                    aria-pressed={!!active[t.cmd]}
                    onClick={() => exec(t.cmd)}
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100',
                      active[t.cmd] && 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100',
                    )}
                  >
                    {t.icon}
                  </button>
                ))}
              <button
                type="button"
                title="Link (Ctrl+K)"
                aria-label="Insert link"
                onClick={openLink}
                className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Clear formatting"
                aria-label="Clear formatting"
                onClick={() => exec('removeFormat')}
                className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <RemoveFormatting className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
