"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Captions, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/cn";

type Props = {
  lessonId: string;
  provider: "LOCAL" | "YOUTUBE" | "VIMEO";
  src: string; // за LOCAL — /api/media/<id>; за YOUTUBE/VIMEO — ID на видеото
  subtitlesSrc?: string | null;
  startAt?: number;
  trackProgress: boolean;
  title: string;
  knownDuration?: number; // резервна стойност, ако файлът няма метаданни за продължителност (напр. WebM от MediaRecorder)
};

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function VideoPlayer(props: Props) {
  if (props.provider === "YOUTUBE" || props.provider === "VIMEO") {
    const id = props.src.replace(/[^A-Za-z0-9_-]/g, "");
    const url =
      props.provider === "YOUTUBE"
        ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1${props.startAt ? `&start=${Math.floor(props.startAt)}` : ""}`
        : `https://player.vimeo.com/video/${id}?dnt=1${props.startAt ? `#t=${Math.floor(props.startAt)}s` : ""}`;
    return (
      <div className="aspect-video w-full overflow-hidden rounded-[var(--radius-card)] bg-ink">
        <iframe src={url} title={props.title} className="h-full w-full" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" loading="lazy" />
      </div>
    );
  }
  return <LocalPlayer {...props} />;
}

function LocalPlayer({ lessonId, src, subtitlesSrc, startAt = 0, trackProgress, title, knownDuration = 0 }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(knownDuration);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [fs, setFs] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumed, setResumed] = useState(startAt > 5);
  const watched = useRef(0);
  const lastTick = useRef<number | null>(null);

  const save = useCallback(
    (beacon = false) => {
      const v = video.current;
      if (!v || !trackProgress) return;
      const delta = Math.round(watched.current);
      watched.current -= delta;
      const body = JSON.stringify({ lessonId, positionSeconds: Math.floor(v.currentTime), watchedDelta: Math.min(delta, 600) });
      if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/progress", new Blob([body], { type: "application/json" }));
      else fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
    },
    [lessonId, trackProgress],
  );

  useEffect(() => {
    const id = window.setInterval(() => playing && save(), 15000);
    const onHide = () => document.visibilityState === "hidden" && save(true);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onHide);
      save(true);
    };
  }, [playing, save]);

  useEffect(() => {
    const onFs = () => setFs(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    for (const t of Array.from(v.textTracks)) t.mode = captions ? "showing" : "hidden";
  }, [captions]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => setError("Видеото не може да бъде пуснато."));
    else v.pause();
  };
  const seek = (s: number) => {
    const v = video.current;
    if (v) v.currentTime = Math.max(0, Math.min(s, v.duration || s));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === "INPUT" && (e.target as HTMLInputElement).type === "range" && ["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    if (e.key === " " || e.key === "k") { e.preventDefault(); toggle(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); seek((video.current?.currentTime ?? 0) + 5); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); seek((video.current?.currentTime ?? 0) - 5); }
    else if (e.key === "m") setMuted((m) => !m);
    else if (e.key === "f") fullscreen();
  };
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrap.current?.requestFullscreen?.().catch(() => {});
  };

  return (
    <div ref={wrap} className="group relative aspect-video w-full overflow-hidden rounded-[var(--radius-card)] bg-ink text-white" onKeyDown={onKey}>
      <video
        ref={video}
        src={src}
        className="h-full w-full cursor-pointer"
        preload="metadata"
        playsInline
        crossOrigin="use-credentials"
        muted={muted}
        aria-label={title}
        onClick={toggle}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget;
          if (Number.isFinite(v.duration) && v.duration > 0) setDuration(v.duration);
          v.volume = volume;
          v.playbackRate = speed;
          const d = Number.isFinite(v.duration) ? v.duration : knownDuration;
          if (startAt > 5 && (!d || startAt < d - 5)) v.currentTime = startAt;
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          const now = performance.now();
          if (lastTick.current != null && !e.currentTarget.paused) {
            const real = (now - lastTick.current) / 1000;
            watched.current += Math.min(real * speed, 2); // реално изгледано време, не скокове
          }
          lastTick.current = now;
          setTime(t);
        }}
        onPlay={() => { setPlaying(true); setResumed(false); lastTick.current = performance.now(); }}
        onPause={() => { setPlaying(false); lastTick.current = null; save(); }}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0 && setDuration(e.currentTarget.duration)}
        onEnded={() => { setPlaying(false); save(); }}
        onError={() => setError("Видеото не може да бъде заредено. Проверете връзката си или опитайте по-късно.")}
      >
        {subtitlesSrc && <track kind="subtitles" src={subtitlesSrc} srcLang="bg" label="Български" />}
      </video>

      {error && <div role="alert" className="absolute inset-0 grid place-items-center bg-ink/90 p-6 text-center text-[15px]">{error}</div>}

      {!playing && !error && (
        <button type="button" onClick={toggle} className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-brand shadow-lg transition-transform duration-150 hover:scale-105 active:scale-95" aria-label="Пусни видеото">
          <Play className="ml-1 h-7 w-7" fill="currentColor" aria-hidden />
        </button>
      )}
      {resumed && !playing && (
        <p className="absolute left-4 top-4 rounded-full bg-ink/80 px-3 py-1 text-sm">Продължавате от {formatClock(startAt)}</p>
      )}

      <div className={cn("absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 to-transparent px-3 pb-2 pt-8 transition-opacity duration-200", playing ? "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" : "opacity-100")}>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Позиция във видеото"
          aria-valuetext={`${formatClock(time)} от ${formatClock(duration)}`}
          className="h-1.5 w-full cursor-pointer accent-[var(--color-brand)]"
        />
        <div className="mt-1 flex items-center gap-1 text-sm">
          <CtrlButton label={playing ? "Пауза" : "Пусни"} onClick={toggle}>{playing ? <Pause className="h-5 w-5" aria-hidden /> : <Play className="h-5 w-5" aria-hidden />}</CtrlButton>
          <CtrlButton label="Назад 10 секунди" onClick={() => seek(time - 10)}><RotateCcw className="h-4 w-4" aria-hidden /></CtrlButton>
          <CtrlButton label={muted ? "Включи звука" : "Изключи звука"} onClick={() => setMuted((m) => !m)}>{muted || volume === 0 ? <VolumeX className="h-5 w-5" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}</CtrlButton>
          <input
            type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume}
            onChange={(e) => { const v = Number(e.target.value); setVolume(v); setMuted(v === 0); if (video.current) video.current.volume = v; }}
            aria-label="Сила на звука" className="hidden w-20 accent-white sm:block"
          />
          <span className="ml-2 tabular text-white/90">{formatClock(time)} / {formatClock(duration)}</span>
          <span className="flex-1" />
          <label className="sr-only" htmlFor={`speed-${lessonId}`}>Скорост</label>
          <select
            id={`speed-${lessonId}`}
            value={speed}
            onChange={(e) => { const s = Number(e.target.value); setSpeed(s); if (video.current) video.current.playbackRate = s; }}
            className="h-9 rounded-md bg-transparent px-1 text-sm text-white hover:bg-white/10 [&>option]:text-ink"
          >
            {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
          </select>
          {subtitlesSrc && <CtrlButton label={captions ? "Скрий субтитрите" : "Покажи субтитрите"} pressed={captions} onClick={() => setCaptions((c) => !c)}><Captions className="h-5 w-5" aria-hidden /></CtrlButton>}
          <CtrlButton label={fs ? "Изход от цял екран" : "Цял екран"} onClick={fullscreen}>{fs ? <Minimize className="h-5 w-5" aria-hidden /> : <Maximize className="h-5 w-5" aria-hidden />}</CtrlButton>
        </div>
      </div>
    </div>
  );
}

function CtrlButton({ label, onClick, children, pressed }: { label: string; onClick: () => void; children: React.ReactNode; pressed?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed} className={cn("grid h-9 w-9 place-items-center rounded-md hover:bg-white/15", pressed && "bg-white/20")}>
      {children}
    </button>
  );
}
