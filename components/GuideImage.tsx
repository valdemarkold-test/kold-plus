"use client";
import { useRef } from "react";

export type GuideImg = { src: string; alt: string; width: number; height: number };

/** Skærmbillede i en guide. Klik åbner det i fuld størrelse; Esc eller klik udenfor lukker. */
export function GuideImage({ src, alt, width, height }: GuideImg) {
  const dlg = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="guide-thumb" onClick={() => dlg.current?.showModal()} aria-label={`Vis større: ${alt}`}>
        <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
      </button>
      <dialog
        ref={dlg}
        className="guide-lightbox"
        aria-label={alt}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <button type="button" className="guide-close" onClick={() => dlg.current?.close()} aria-label="Luk">✕</button>
        <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
      </dialog>
    </>
  );
}
