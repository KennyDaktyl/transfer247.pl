"use client";

import { useState } from "react";

/** Full review text is always in the HTML; long ones are only visually
 * clamped until the visitor expands them. */
export function ReviewText({ text, moreLabel, lessLabel }: { text: string; moreLabel: string; lessLabel: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 280;

  return (
    <div className="mt-3">
      <p className={`whitespace-pre-line text-[14.5px] leading-relaxed text-muted ${long && !expanded ? "line-clamp-6" : ""}`}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="text-primary mt-1 text-[13.5px] font-medium hover:underline"
        >
          {expanded ? lessLabel : moreLabel}
        </button>
      )}
    </div>
  );
}
