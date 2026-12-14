"use client";
import { useEffect, useState, useTransition } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush, setWeeklyReminder } from "@/app/actions";

type Env = "loading" | "unsupported" | "ios-browser" | "ready";

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function PushCard({ reminderOn, deviceCount }: { reminderOn: boolean; deviceCount: number }) {
  const [env, setEnv] = useState<Env>("loading");
  const [subscribed, setSubscribed] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [pending, start] = useTransition();

  useEffect(() => {
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setEnv(ios && !standalone ? "ios-browser" : "unsupported");
      return;
    }
    setEnv("ready");
    navigator.serviceWorker.getRegistration().then(async (reg) => setSubscribed(!!(await reg?.pushManager.getSubscription())));
  }, []);

  const subscribe = () =>
    start(async () => {
      setMsg({});
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") return setMsg({ err: "Notifikationer er ikke tilladt. Slå dem til i telefonens indstillinger for appen." });
        const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) });
        const j = sub.toJSON();
        const r = await savePushSubscription({ endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth });
        if (r.error) return setMsg({ err: r.error });
        setSubscribed(true);
        setMsg({ ok: "Påmindelser er slået til på denne enhed." });
      } catch (e) {
        setMsg({ err: e instanceof Error ? e.message : "Kunne ikke slå notifikationer til." });
      }
    });

  const unsubscribe = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await removePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setSubscribed(false);
      setMsg({ ok: "Slået fra på denne enhed." });
    });

  return (
    <div className="stack">
      <p className="sub">Søndag aften får du en besked med ugens kilometer og en påmindelse om at kigge ugen igennem og lave en rapport til Claude.</p>
      {env === "ios-browser" && (
        <p className="note">På iPhone virker påmindelser kun, når appen er lagt på hjemmeskærmen: tryk på <b>Del</b>-knappen i Safari, vælg <b>Føj til hjemmeskærm</b>, og åbn appen derfra. Kom så tilbage hertil.</p>
      )}
      {env === "unsupported" && <p className="note">Denne browser understøtter ikke påmindelser. Prøv at åbne appen fra hjemmeskærmen eller i Chrome/Safari.</p>}
      {env === "ready" && (
        <div className="row">
          {subscribed ? (
            <>
              <button className="btn" disabled={pending} onClick={unsubscribe}>Slå fra på denne enhed</button>
              <button className="btn" disabled={pending} onClick={() => start(async () => { const r = await sendTestPush(); setMsg(r.error ? { err: r.error } : { ok: r.message }); })}>Send en testbesked</button>
            </>
          ) : (
            <button className="btn btn-primary" disabled={pending} onClick={subscribe}>{pending ? "Slår til…" : "Slå ugentlig påmindelse til"}</button>
          )}
        </div>
      )}
      {deviceCount > 0 && (
        <label className="check">
          <input type="checkbox" defaultChecked={reminderOn} onChange={(e) => start(async () => { await setWeeklyReminder(e.target.checked); })} />
          Send ugentlig påmindelse ({deviceCount} enhed{deviceCount > 1 ? "er" : ""} tilmeldt)
        </label>
      )}
      {msg.ok && <p className="ok" role="status">{msg.ok}</p>}
      {msg.err && <p className="error" role="alert">{msg.err}</p>}
    </div>
  );
}
