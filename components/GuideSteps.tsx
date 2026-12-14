import type { ReactNode } from "react";
import { GuideImage, type GuideImg } from "./GuideImage";

export type GuideStep = { title: ReactNode; text?: ReactNode; image?: GuideImg };

/** Fold-ud med nummererede trin og skærmbilleder. Intet fylder, før den åbnes. */
export function GuideSteps({ summary, steps, open, children }: { summary: string; steps: GuideStep[]; open?: boolean; children?: ReactNode }) {
  return (
    <details className="howto" open={open}>
      <summary>{summary}</summary>
      <ol className="guide-steps">
        {steps.map((s, i) => (
          <li key={i}>
            <p className="guide-title">{s.title}</p>
            {s.text && <p className="sub">{s.text}</p>}
            {s.image && <GuideImage {...s.image} />}
          </li>
        ))}
      </ol>
      {children}
    </details>
  );
}

export { GuideImage };
