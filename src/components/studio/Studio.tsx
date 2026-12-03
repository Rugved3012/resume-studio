import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Camera, Eye, Gauge, History, Keyboard, LayoutTemplate, PenLine, Redo2, Undo2 } from 'lucide-react';
import { useHistory, useStudioStore } from '@/store/studioStore';
import { useUiStore, type LeftTab } from '@/store/uiStore';
import { useFitToPage } from '@/hooks/useFitToPage';
import { useMediaQuery } from '@/hooks/useThemeMode';
import { getTemplate } from '@/templates';
import { cn } from '@/lib/cn';
import type { Resume } from '@/types/resume';
import { Canvas } from '@/components/canvas/Canvas';
import { ContentEditor } from '@/components/editor/ContentEditor';
import { DesignPanel } from '@/components/design/DesignPanel';
import { CopilotPanel } from '@/components/copilot/CopilotPanel';
import { HistoryPanel } from '@/components/history/HistoryPanel';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Modal } from '@/components/ui/Modal';
import { IconButton, Kbd } from '@/components/ui/primitives';
import { toast } from '@/components/ui/Toast';
import { ExportMenu } from './ExportMenu';
import { ThemeModeMenu } from './ThemeModeMenu';
import { AccountButton } from '@/components/account/AccountButton';

const TABS: Array<{ id: LeftTab; label: string; icon: JSX.Element }> = [
  { id: 'content', label: 'Content', icon: <PenLine className="h-3.5 w-3.5" /> },
  { id: 'design', label: 'Design', icon: <LayoutTemplate className="h-3.5 w-3.5" /> },
  { id: 'copilot', label: 'Co-Pilot', icon: <Gauge className="h-3.5 w-3.5" /> },
  { id: 'history', label: 'History', icon: <History className="h-3.5 w-3.5" /> },
];

function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows: Array<[string, string]> = [
    ['Undo', 'Ctrl/⌘ Z'],
    ['Redo', 'Ctrl/⌘ ⇧ Z'],
    ['Export PDF', 'Ctrl/⌘ P'],
    ['Save snapshot', 'Ctrl/⌘ S'],
    ['New bullet', 'Enter (in a bullet)'],
    ['Insert link', 'Ctrl/⌘ K (in rich text)'],
    ['Bold / Italic / Underline', 'Ctrl/⌘ B / I / U'],
    ['Zoom preview', 'Ctrl/⌘ + scroll'],
  ];
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" width="max-w-sm">
      <dl className="divide-y divide-zinc-100 dark:divide-zinc-800">
        {rows.map(([a, k]) => (
          <div key={a} className="flex items-center justify-between py-2 text-xs">
            <dt className="text-zinc-600 dark:text-zinc-300">{a}</dt>
            <dd>
              <Kbd>{k}</Kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

function TopBar({ resume, onBack }: { resume: Resume; onBack: () => void }) {
  const updateMeta = useStudioStore((s) => s.updateMeta);
  const saveSnapshot = useStudioStore((s) => s.saveSnapshot);
  const { canUndo, canRedo, undo, redo } = useHistory();
  const [shortcuts, setShortcuts] = useState(false);
  const template = getTemplate(resume.templateId);

  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 border-b border-zinc-200 bg-white px-2 dark:border-zinc-800 dark:bg-zinc-900">
      <IconButton label="All resumes" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" />
      </IconButton>
      <div className="mx-1 hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-800" />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          value={resume.meta.title}
          onChange={(e) => updateMeta({ title: e.target.value })}
          className="min-w-0 max-w-xs flex-1 truncate rounded-md bg-transparent px-1.5 py-1 text-sm font-semibold text-zinc-900 outline-none hover:bg-zinc-100 focus:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800 dark:focus:bg-zinc-800"
          aria-label="Resume title"
        />
        <span className="hidden truncate text-[11px] text-zinc-400 md:inline">{template.name}</span>
      </div>
      <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
        <Undo2 className="h-4 w-4" />
      </IconButton>
      <IconButton label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}>
        <Redo2 className="h-4 w-4" />
      </IconButton>
      <IconButton
        label="Save snapshot (Ctrl+S)"
        onClick={() => {
          const s = saveSnapshot();
          if (s) toast.success('Snapshot saved', 'Find it in the History tab.');
        }}
        className="hidden sm:inline-flex"
      >
        <Camera className="h-4 w-4" />
      </IconButton>
      <IconButton label="Keyboard shortcuts" onClick={() => setShortcuts(true)} className="hidden md:inline-flex">
        <Keyboard className="h-4 w-4" />
      </IconButton>
      <ThemeModeMenu />
      <ExportMenu resume={resume} />
      <AccountButton />
      <ShortcutsDialog open={shortcuts} onClose={() => setShortcuts(false)} />
    </header>
  );
}

function LeftPanel({ resume }: { resume: Resume }) {
  const tab = useUiStore((s) => s.leftTab);
  const setTab = useUiStore((s) => s.setLeftTab);
  return (
    <div className="flex h-full min-h-0 flex-col bg-zinc-50 dark:bg-zinc-950">
      <nav className="flex shrink-0 gap-0.5 border-b border-zinc-200 px-2 pt-2 dark:border-zinc-800" role="tablist" aria-label="Studio panels">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'relative flex items-center gap-1.5 rounded-t-md px-3 pb-2 pt-1.5 text-xs font-medium transition',
              tab === t.id ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300',
            )}
          >
            {t.icon}
            {t.label}
            {tab === t.id && <motion.span layoutId="tab-underline" className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />}
          </button>
        ))}
      </nav>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-3">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.12 }}>
            <ErrorBoundary label={`${tab} panel`}>
              {tab === 'content' && <ContentEditor resume={resume} />}
              {tab === 'design' && <DesignPanel resume={resume} />}
              {tab === 'copilot' && <CopilotPanel resume={resume} />}
              {tab === 'history' && <HistoryPanel resume={resume} />}
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

export function Studio({ resume }: { resume: Resume }) {
  const setActive = useStudioStore((s) => s.setActive);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const mobileOpen = useUiStore((s) => s.mobilePreviewOpen);
  const setMobileOpen = useUiStore((s) => s.setMobilePreviewOpen);
  useFitToPage();

  return (
    <div className="flex h-full flex-col">
      <TopBar resume={resume} onBack={() => setActive(null)} />
      {isDesktop ? (
        <div className="flex min-h-0 flex-1">
          <aside className="w-[440px] shrink-0 border-r border-zinc-200 xl:w-[500px] dark:border-zinc-800">
            <LeftPanel resume={resume} />
          </aside>
          <main className="min-w-0 flex-1">
            <Canvas resume={resume} />
          </main>
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <LeftPanel resume={resume} />
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="absolute bottom-5 right-5 z-20 inline-flex h-11 items-center gap-2 rounded-full bg-zinc-900 px-4 text-sm font-medium text-white shadow-pop dark:bg-white dark:text-zinc-900"
          >
            <Eye className="h-4 w-4" /> Preview
          </button>
          <AnimatePresence>
            {mobileOpen && (
              <>
                <motion.div className="fixed inset-0 z-30 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
                <motion.div
                  className="fixed inset-x-0 bottom-0 top-10 z-40 overflow-hidden rounded-t-2xl border-t border-zinc-200 shadow-pop dark:border-zinc-800"
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', stiffness: 320, damping: 34 }}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.5 }}
                  onDragEnd={(_, info) => info.offset.y > 140 && setMobileOpen(false)}
                >
                  <div className="flex justify-center bg-white pt-2 dark:bg-zinc-900">
                    <span className="h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  </div>
                  <div className="h-[calc(100%-12px)]">
                    <Canvas resume={resume} onClose={() => setMobileOpen(false)} />
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
