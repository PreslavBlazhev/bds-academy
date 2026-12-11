"use client";

import { useActionState, useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { addNoteAction, deleteNoteAction, type NoteState } from "@/features/learning/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { formatDateTime } from "@/lib/format";

export function NotesPanel({ lessonId, notes }: { lessonId: string; notes: { id: string; body: string; createdAt: Date }[] }) {
  const [s, action, pending] = useActionState<NoteState, FormData>(addNoteAction, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s.ok) form.current?.reset(); }, [s]);
  return (
    <section aria-labelledby="notes-h" className="rounded-[var(--radius-card)] border border-line p-5">
      <h2 id="notes-h" className="text-lg font-bold">Моите бележки</h2>
      <p className="text-sm text-muted">Видими са само за Вас.</p>
      <form ref={form} action={action} className="mt-4 space-y-2">
        <input type="hidden" name="lessonId" value={lessonId} />
        <label htmlFor="note-body" className="sr-only">Нова бележка</label>
        <Textarea id="note-body" name="body" rows={3} maxLength={5000} placeholder="Запишете мисъл или въпрос…" aria-describedby="note-msg" />
        <div className="flex items-center justify-between gap-3">
          <p id="note-msg" role={s.error ? "alert" : undefined} className="text-sm text-danger">{s.error}</p>
          <Button type="submit" size="sm" variant="secondary" loading={pending}>Запази бележка</Button>
        </div>
      </form>
      {notes.length > 0 && (
        <ul className="mt-5 space-y-3 border-t border-line pt-4">
          {notes.map((n) => (
            <li key={n.id} className="flex gap-3">
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap break-words text-[15px] text-ink">{n.body}</p>
                <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
              </div>
              <form action={deleteNoteAction}>
                <input type="hidden" name="noteId" value={n.id} />
                <button type="submit" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-danger-tint hover:text-danger" aria-label="Изтрий бележката"><Trash2 className="h-4 w-4" aria-hidden /></button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
