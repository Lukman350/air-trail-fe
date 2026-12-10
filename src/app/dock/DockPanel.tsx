import { X } from 'lucide-react';
import { useDock } from '@/shared/lib/dock';

/** The title and close button of a dock popover, over its content. */
export default function DockPanel({ title, children }: { title: string; children: React.ReactNode }) {
  const close = useDock((state) => state.close);

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        <button type="button" aria-label={`Close ${title}`} className="cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground" onClick={close}>
          <X className="size-4" />
        </button>
      </div>
      {children}
    </div>
  );
}
