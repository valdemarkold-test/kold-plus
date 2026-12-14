"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Skal matche PAGES i public/sw.js. */
const PAGES_CACHE = "koldplus-pages-v1";
const clearOfflinePages = () => {
  if ("caches" in window) caches.delete(PAGES_CACHE).catch(() => {});
};

export function RegisterSW() {
  const path = usePathname();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
    // Log ud: slet de gemte sider med brugerens data, før serveren logger ud.
    const onSubmit = (e: SubmitEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("form[data-logout]")) clearOfflinePages();
    };
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
  }, []);
  useEffect(() => {
    // Ender man på login (udløbet session, slettet konto osv.), må intet gemt blive liggende.
    if (path.startsWith("/login")) clearOfflinePages();
  }, [path]);
  return null;
}
