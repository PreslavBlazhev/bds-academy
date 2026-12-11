"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";

export type Uploaded = { id: string; filename: string; kind: string; storageKey: string; visibility: string; sizeBytes: number };

/** Качване с прогрес (XHR). Връща записа на файла; формата пази само идентификатора. */
export function UploadField({ accept, only, courseId, label = "Качи файл", onUploaded }: { accept: string; only?: string; courseId?: string; label?: string; onUploaded: (u: Uploaded) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = (file: File) => {
    setError(null);
    setProgress(0);
    const fd = new FormData();
    fd.append("file", file);
    if (only) fd.append("only", only);
    if (courseId) fd.append("courseId", courseId);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 400) setError(res.error ?? "Грешка при качване.");
        else onUploaded(res);
      } catch {
        setError("Грешка при качване.");
      }
      if (input.current) input.current.value = "";
    };
    xhr.onerror = () => { setProgress(null); setError("Връзката прекъсна. Опитайте отново."); };
    xhr.send(fd);
  };
  return (
    <div>
      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-white px-4 text-sm font-semibold text-ink hover:bg-surface focus-within:ring-2 focus-within:ring-brand/40">
        <Upload className="h-4 w-4" aria-hidden /> {progress != null ? `Качване… ${progress}%` : label}
        <input ref={input} type="file" accept={accept} className="sr-only" disabled={progress != null} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {progress != null && <div className="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-tint" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-brand" style={{ width: `${progress}%` }} /></div>}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
