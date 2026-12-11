"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { CONSENT_COOKIE, parseConsent, type Consent } from "@/lib/consent";
import { recordConsentAction } from "@/features/consent/actions";

const OPEN_EVENT = "bds:open-cookie-settings";

function readConsent(): Consent | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
  return parseConsent(m?.[1]);
}

function writeConsent(c: Consent) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(c))}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax${secure}`;
  window.dispatchEvent(new CustomEvent("bds:consent", { detail: c }));
}

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))} className={className ?? "text-left text-sm text-muted underline-offset-4 hover:text-brand-hover hover:underline"}>
      Настройки за бисквитки
    </button>
  );
}

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const c = readConsent();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- първоначално четене на бисквитката след хидратация
    if (!c) setOpen(true);
    else {
      setAnalytics(c.analytics);
      setMarketing(c.marketing);
    }
    const onOpen = () => {
      setDetails(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  if (!open) return null;

  const save = (c: Consent) => {
    writeConsent(c);
    void recordConsentAction(c.analytics, c.marketing);
    setOpen(false);
  };

  return (
    <div role="dialog" aria-modal="false" aria-labelledby="cookie-title" className="fixed inset-x-3 bottom-3 z-50 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[26rem]">
      <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-[var(--shadow-lift)]">
        <h2 id="cookie-title" className="text-base font-bold">Бисквитки</h2>
        <p className="mt-2 text-sm text-muted">
          Използваме необходими бисквитки за вход, количка и сигурност. Аналитични и маркетингови бисквитки използваме само с Вашето съгласие.{" "}
          <Link href="/cookies" className="text-brand-hover underline">Научете повече</Link>.
        </p>
        {details && (
          <fieldset className="mt-4 space-y-3 rounded-lg border border-line p-3 text-sm">
            <legend className="sr-only">Категории бисквитки</legend>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked disabled className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
              <span><span className="font-medium text-ink">Необходими</span> — винаги активни.</span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
              <span><span className="font-medium text-ink">Аналитични</span> — помагат ни да разберем кои страници са полезни.</span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
              <span><span className="font-medium text-ink">Маркетингови</span> — измерване на рекламни кампании.</span>
            </label>
          </fieldset>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => save({ analytics: true, marketing: true, v: 1 })}>Приемам всички</Button>
          <Button size="sm" variant="outline" onClick={() => save({ analytics: false, marketing: false, v: 1 })}>Само необходимите</Button>
          {details ? (
            <Button size="sm" variant="ghost" onClick={() => save({ analytics, marketing, v: 1 })}>Запази избора</Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setDetails(true)}>Настройки</Button>
          )}
        </div>
      </div>
    </div>
  );
}
