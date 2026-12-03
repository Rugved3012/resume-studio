import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { temporal } from 'zundo';
import { produce, type Draft } from 'immer';
import { useStore } from 'zustand';
import type {
  Bullet,
  ItemSection,
  PersonalInfo,
  Resume,
  ResumeItem,
  Section,
  SectionType,
  Snapshot,
  TemplateId,
  ThemeSettings,
} from '@/types/resume';
import { cloneResumeWithNewIds, newBullet, newItemFor, newSection } from '@/data/factories';
import { migrateResume } from '@/io/migrate';
import { uid, nowIso } from '@/lib/id';

/* ------------------------------------------------------------------------------------------------
 * State shape
 * ---------------------------------------------------------------------------------------------- */

interface DocumentState {
  documents: Record<string, Resume>;
  order: string[];
  activeId: string | null;
  snapshots: Snapshot[];
}

interface DocumentActions {
  // Workspace-level
  createResume: (resume: Resume) => string;
  importResumes: (resumes: Resume[]) => string[];
  duplicateResume: (id: string, title?: string) => string | null;
  deleteResume: (id: string) => void;
  renameResume: (id: string, title: string) => void;
  setActive: (id: string | null) => void;
  replaceActive: (resume: Resume) => void;

  // Active resume
  mutateActive: (recipe: (draft: Draft<Resume>) => void) => void;
  updateMeta: (patch: Partial<Pick<Resume['meta'], 'title' | 'targetRole'>>) => void;
  updatePersonal: (patch: Partial<PersonalInfo>) => void;
  setTemplate: (templateId: TemplateId, themeDefaults?: Partial<ThemeSettings>) => void;
  updateTheme: (patch: Partial<ThemeSettings>) => void;
  setJobDescription: (text: string) => void;

  addSection: (type: SectionType, title?: string) => string | null;
  removeSection: (sectionId: string) => void;
  moveSection: (activeSectionId: string, overSectionId: string) => void;
  updateSection: (sectionId: string, patch: { title?: string; visible?: boolean; html?: string }) => void;

  addItem: (sectionId: string, afterItemId?: string) => string | null;
  updateItem: <T extends ResumeItem>(sectionId: string, itemId: string, patch: Partial<T>) => void;
  removeItem: (sectionId: string, itemId: string) => void;
  duplicateItem: (sectionId: string, itemId: string) => void;
  moveItem: (sectionId: string, activeItemId: string, overItemId: string) => void;

  addBullet: (sectionId: string, itemId: string, afterBulletId?: string, html?: string) => string | null;
  updateBullet: (sectionId: string, itemId: string, bulletId: string, html: string) => void;
  removeBullet: (sectionId: string, itemId: string, bulletId: string) => void;
  moveBullet: (sectionId: string, itemId: string, activeBulletId: string, overBulletId: string) => void;

  // Snapshots
  saveSnapshot: (label?: string) => Snapshot | null;
  restoreSnapshot: (snapshotId: string) => void;
  deleteSnapshot: (snapshotId: string) => void;
}

export type StudioState = DocumentState & DocumentActions;

type TrackedState = Pick<DocumentState, 'documents' | 'order'>;

const MAX_SNAPSHOTS_PER_RESUME = 30;
const HISTORY_LIMIT = 150;

/* ------------------------------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------------------------- */

export function arrayMoveById<T extends { id: string }>(list: T[], activeId: string, overId: string): T[] {
  const from = list.findIndex((x) => x.id === activeId);
  const to = list.findIndex((x) => x.id === overId);
  if (from < 0 || to < 0 || from === to) return list;
  const next = list.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

function findSection(draft: Draft<Resume>, sectionId: string): Draft<Section> | undefined {
  return draft.sections.find((s) => s.id === sectionId);
}

function findItemSection(draft: Draft<Resume>, sectionId: string): Draft<ItemSection> | undefined {
  const s = findSection(draft, sectionId);
  return s && s.type !== 'summary' ? (s as Draft<ItemSection>) : undefined;
}

function findItem(draft: Draft<Resume>, sectionId: string, itemId: string): Draft<ResumeItem> | undefined {
  const s = findItemSection(draft, sectionId);
  return s ? (s.items as Draft<ResumeItem>[]).find((i) => i.id === itemId) : undefined;
}

function itemBullets(item: Draft<ResumeItem> | undefined): Draft<Bullet>[] | undefined {
  return item && 'bullets' in item ? (item.bullets as Draft<Bullet>[]) : undefined;
}

/**
 * Leading-edge throttle for history recording: the first change of a burst (e.g. a typing run)
 * records the pre-burst state; subsequent changes within `ms` are coalesced into that entry.
 */
function leadingThrottle<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void {
  let last = 0;
  return (...args: A) => {
    const now = Date.now();
    if (now - last > ms) fn(...args);
    last = now;
  };
}

/* ------------------------------------------------------------------------------------------------
 * Store
 * ---------------------------------------------------------------------------------------------- */

export const useStudioStore = create<StudioState>()(
  persist(
    temporal(
      (set, get) => {
        /** Applies an immer recipe to the active resume and bumps `updatedAt`. No-op when nothing changed. */
        const mutate = (recipe: (draft: Draft<Resume>) => void) => {
          const { activeId, documents } = get();
          if (!activeId || !documents[activeId]) return;
          const current = documents[activeId];
          const next = produce(current, (draft) => {
            recipe(draft);
          });
          if (next === current) return;
          const stamped = produce(next, (d) => {
            d.meta.updatedAt = nowIso();
          });
          set({ documents: { ...documents, [activeId]: stamped } });
        };

        return {
          documents: {},
          order: [],
          activeId: null,
          snapshots: [],

          createResume: (resume) => {
            const r = migrateResume(resume);
            set((s) => ({ documents: { ...s.documents, [r.id]: r }, order: [r.id, ...s.order.filter((x) => x !== r.id)], activeId: r.id }));
            return r.id;
          },

          importResumes: (resumes) => {
            const ids: string[] = [];
            set((s) => {
              const documents = { ...s.documents };
              const order = [...s.order];
              for (const raw of resumes) {
                const r0 = migrateResume(raw);
                const r = documents[r0.id] ? { ...r0, id: uid('res') } : r0;
                documents[r.id] = r;
                order.unshift(r.id);
                ids.push(r.id);
              }
              return { documents, order };
            });
            return ids;
          },

          duplicateResume: (id, title) => {
            const src = get().documents[id];
            if (!src) return null;
            const copy = cloneResumeWithNewIds(src, title ?? `${src.meta.title} (Copy)`);
            set((s) => {
              const idx = s.order.indexOf(id);
              const order = s.order.slice();
              order.splice(idx + 1, 0, copy.id);
              return { documents: { ...s.documents, [copy.id]: copy }, order };
            });
            return copy.id;
          },

          deleteResume: (id) =>
            set((s) => {
              const documents = { ...s.documents };
              delete documents[id];
              return {
                documents,
                order: s.order.filter((x) => x !== id),
                activeId: s.activeId === id ? null : s.activeId,
                snapshots: s.snapshots.filter((sn) => sn.resumeId !== id),
              };
            }),

          renameResume: (id, title) =>
            set((s) => {
              const doc = s.documents[id];
              if (!doc) return {};
              return { documents: { ...s.documents, [id]: { ...doc, meta: { ...doc.meta, title, updatedAt: nowIso() } } } };
            }),

          setActive: (id) => set({ activeId: id }),

          replaceActive: (resume) => {
            const { activeId, documents } = get();
            if (!activeId) return;
            set({ documents: { ...documents, [activeId]: { ...migrateResume(resume), id: activeId } } });
          },

          mutateActive: (recipe) => mutate(recipe),

          updateMeta: (patch) =>
            mutate((d) => {
              Object.assign(d.meta, patch);
            }),

          updatePersonal: (patch) =>
            mutate((d) => {
              Object.assign(d.personal, patch);
            }),

          setTemplate: (templateId, themeDefaults) =>
            mutate((d) => {
              d.templateId = templateId;
              if (themeDefaults) Object.assign(d.theme, themeDefaults);
            }),

          updateTheme: (patch) =>
            mutate((d) => {
              Object.assign(d.theme, patch);
            }),

          setJobDescription: (text) =>
            mutate((d) => {
              d.jobDescription = text;
            }),

          addSection: (type, title) => {
            const section = newSection(type, title);
            mutate((d) => {
              d.sections.push(section);
            });
            return section.id;
          },

          removeSection: (sectionId) =>
            mutate((d) => {
              d.sections = d.sections.filter((s) => s.id !== sectionId);
            }),

          moveSection: (activeSectionId, overSectionId) =>
            mutate((d) => {
              d.sections = arrayMoveById(d.sections, activeSectionId, overSectionId);
            }),

          updateSection: (sectionId, patch) =>
            mutate((d) => {
              const s = findSection(d, sectionId);
              if (!s) return;
              if (patch.title !== undefined) s.title = patch.title;
              if (patch.visible !== undefined) s.visible = patch.visible;
              if (patch.html !== undefined && s.type === 'summary') s.html = patch.html;
            }),

          addItem: (sectionId, afterItemId) => {
            const doc = get().activeId ? get().documents[get().activeId!] : undefined;
            const sec = doc?.sections.find((s) => s.id === sectionId);
            if (!sec || sec.type === 'summary') return null;
            const item = newItemFor(sec.type);
            mutate((d) => {
              const s = findItemSection(d, sectionId);
              if (!s) return;
              const items = s.items as Draft<ResumeItem>[];
              const idx = afterItemId ? items.findIndex((i) => i.id === afterItemId) : -1;
              if (idx >= 0) items.splice(idx + 1, 0, item as Draft<ResumeItem>);
              else items.push(item as Draft<ResumeItem>);
            });
            return item.id;
          },

          updateItem: (sectionId, itemId, patch) =>
            mutate((d) => {
              const item = findItem(d, sectionId, itemId);
              if (item) Object.assign(item, patch);
            }),

          removeItem: (sectionId, itemId) =>
            mutate((d) => {
              const s = findItemSection(d, sectionId);
              if (!s) return;
              (s as { items: Draft<ResumeItem>[] }).items = (s.items as Draft<ResumeItem>[]).filter((i) => i.id !== itemId);
            }),

          duplicateItem: (sectionId, itemId) =>
            mutate((d) => {
              const s = findItemSection(d, sectionId);
              if (!s) return;
              const items = s.items as Draft<ResumeItem>[];
              const idx = items.findIndex((i) => i.id === itemId);
              if (idx < 0) return;
              const clone = JSON.parse(JSON.stringify(items[idx])) as ResumeItem & { bullets?: Bullet[] };
              clone.id = uid('itm');
              if (clone.bullets) clone.bullets = clone.bullets.map((b) => ({ ...b, id: uid('b') }));
              items.splice(idx + 1, 0, clone as Draft<ResumeItem>);
            }),

          moveItem: (sectionId, activeItemId, overItemId) =>
            mutate((d) => {
              const s = findItemSection(d, sectionId);
              if (!s) return;
              (s as { items: Draft<ResumeItem>[] }).items = arrayMoveById(s.items as Draft<ResumeItem>[], activeItemId, overItemId);
            }),

          addBullet: (sectionId, itemId, afterBulletId, html = '') => {
            const bullet = newBullet(html);
            let added = false;
            mutate((d) => {
              const list = itemBullets(findItem(d, sectionId, itemId));
              if (!list) return;
              const idx = afterBulletId ? list.findIndex((x) => x.id === afterBulletId) : -1;
              if (idx >= 0) list.splice(idx + 1, 0, bullet);
              else list.push(bullet);
              added = true;
            });
            return added ? bullet.id : null;
          },

          updateBullet: (sectionId, itemId, bulletId, html) =>
            mutate((d) => {
              const list = itemBullets(findItem(d, sectionId, itemId));
              const target = list?.find((x) => x.id === bulletId);
              if (target && target.html !== html) target.html = html;
            }),

          removeBullet: (sectionId, itemId, bulletId) =>
            mutate((d) => {
              const item = findItem(d, sectionId, itemId);
              if (item && 'bullets' in item) item.bullets = item.bullets.filter((x) => x.id !== bulletId);
            }),

          moveBullet: (sectionId, itemId, activeBulletId, overBulletId) =>
            mutate((d) => {
              const item = findItem(d, sectionId, itemId);
              if (item && 'bullets' in item) item.bullets = arrayMoveById(item.bullets, activeBulletId, overBulletId);
            }),

          saveSnapshot: (label) => {
            const { activeId, documents, snapshots } = get();
            const doc = activeId ? documents[activeId] : undefined;
            if (!doc) return null;
            const snap: Snapshot = {
              id: uid('snap'),
              resumeId: doc.id,
              label: label?.trim() || `Snapshot · ${new Date().toLocaleString()}`,
              createdAt: nowIso(),
              data: structuredClone(doc),
            };
            const mine = snapshots.filter((s) => s.resumeId === doc.id);
            const others = snapshots.filter((s) => s.resumeId !== doc.id);
            set({ snapshots: [snap, ...mine].slice(0, MAX_SNAPSHOTS_PER_RESUME).concat(others) });
            return snap;
          },

          restoreSnapshot: (snapshotId) => {
            const snap = get().snapshots.find((s) => s.id === snapshotId);
            if (!snap) return;
            set((s) => ({
              documents: { ...s.documents, [snap.resumeId]: { ...structuredClone(snap.data), meta: { ...snap.data.meta, updatedAt: nowIso() } } },
              activeId: snap.resumeId,
            }));
          },

          deleteSnapshot: (snapshotId) => set((s) => ({ snapshots: s.snapshots.filter((x) => x.id !== snapshotId) })),
        };
      },
      {
        limit: HISTORY_LIMIT,
        partialize: (state): TrackedState => ({ documents: state.documents, order: state.order }),
        equality: (a, b) => a.documents === b.documents && a.order === b.order,
        handleSet: (handleSet) => leadingThrottle(handleSet, 650),
      },
    ),
    {
      name: 'resume-studio:data',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        documents: state.documents,
        order: state.order,
        activeId: state.activeId,
        snapshots: state.snapshots,
      }),
      onRehydrateStorage: () => () => {
        // Hydration must not become an undoable step.
        queueMicrotask(() => useStudioStore.temporal.getState().clear());
      },
    },
  ),
);

/* ------------------------------------------------------------------------------------------------
 * Selectors & history hooks
 * ---------------------------------------------------------------------------------------------- */

export const useActiveResume = (): Resume | null =>
  useStudioStore((s) => (s.activeId ? s.documents[s.activeId] ?? null : null));

export function useHistory() {
  const pastCount = useStore(useStudioStore.temporal, (s) => s.pastStates.length);
  const futureCount = useStore(useStudioStore.temporal, (s) => s.futureStates.length);
  return {
    canUndo: pastCount > 0,
    canRedo: futureCount > 0,
    undo: () => useStudioStore.temporal.getState().undo(),
    redo: () => useStudioStore.temporal.getState().redo(),
  };
}

export function getActiveResume(): Resume | null {
  const s = useStudioStore.getState();
  return s.activeId ? s.documents[s.activeId] ?? null : null;
}
