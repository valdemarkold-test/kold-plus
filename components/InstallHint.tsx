"use client";
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Viser "Læg på hjemmeskærmen" på mobil, når siden ikke allerede kører som app. */
export function InstallHint() {
  const [mode, setMode] = useState<"none" | "ios" | "android">("none");
  const [prompt, setPrompt] = useState<Prompt | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    let dismissed = false;
    try { dismissed = localStorage.getItem("install-hint-dismissed") === "1"; } catch {}
    if (standalone || dismissed) return;
    const ua = navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua)) setMode("ios");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as Prompt);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (mode === "none") return null;
  const dismiss = () => {
    try { localStorage.setItem("install-hint-dismissed", "1"); } catch {}
    setMode("none");
  };
  return (
    <div className="card install">
      <img src="/pwa/192.png" alt="" width={48} height={48} />
      <div className="install-text">
        <b>Læg appen på hjemmeskærmen</b>
        {mode === "ios" ? (
          <span>Tryk på <b>Del</b> <svg viewBox="0 0 24 24" aria-label="Del-ikonet"><path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg> nederst i Safari og vælg <b>Føj til hjemmeskærm</b>.</span>
        ) : (
          <span>Så åbner den som en app, og du kan få en ugentlig påmindelse.</span>
        )}
      </div>
      <div className="install-actions">
        {mode === "android" && prompt && <button className="btn btn-primary btn-sm" onClick={async () => { await prompt.prompt(); dismiss(); }}>Installer</button>}
        <button className="linkbtn" onClick={dismiss} aria-label="Luk">Luk</button>
      </div>
    </div>
  );
}
