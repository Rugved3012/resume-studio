import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DraggableAttributes,
} from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface DragHandleProps {
  attributes: DraggableAttributes;
  listeners: HTMLAttributes<HTMLElement> | undefined;
  isDragging: boolean;
}

export function DragHandle({ handle, label = 'Drag to reorder', className }: { handle: DragHandleProps; label?: string; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'flex h-6 w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded text-zinc-300 transition hover:text-zinc-600 active:cursor-grabbing dark:text-zinc-600 dark:hover:text-zinc-300',
        className,
      )}
      {...handle.attributes}
      {...(handle.listeners as HTMLAttributes<HTMLButtonElement>)}
    >
      <GripVertical className="h-3.5 w-3.5" />
    </button>
  );
}

function SortableRow({ id, children }: { id: string; children: (handle: DragHandleProps) => ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
    position: 'relative',
  };
  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging && 'opacity-90 drop-shadow-xl')}>
      {children({ attributes, listeners: listeners as HTMLAttributes<HTMLElement> | undefined, isDragging })}
    </div>
  );
}

/** Generic vertical drag-and-drop list (pointer + keyboard accessible). */
export function SortableList<T extends { id: string }>({
  items,
  onMove,
  renderItem,
  className,
}: {
  items: T[];
  onMove: (activeId: string, overId: string) => void;
  renderItem: (item: T, handle: DragHandleProps, index: number) => ReactNode;
  className?: string;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (e.over && e.active.id !== e.over.id) onMove(String(e.active.id), String(e.over.id));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className={className}>
          {items.map((item, idx) => (
            <SortableRow key={item.id} id={item.id}>
              {(handle) => renderItem(item, handle, idx)}
            </SortableRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
