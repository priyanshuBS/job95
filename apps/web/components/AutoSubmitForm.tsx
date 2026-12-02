"use client";

import { useRef } from "react";

/** A plain GET form that also submits when a <select> or checkbox changes. Works without JS. */
export function AutoSubmitForm({ action, children, className }: { action: string; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      action={action}
      method="get"
      className={className}
      role="search"
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type === "checkbox")) ref.current?.requestSubmit();
      }}
      onSubmit={(e) => {
        // Drop empty fields so URLs stay short and shareable.
        const els = Array.from(e.currentTarget.elements) as HTMLInputElement[];
        for (const el of els) if (el.name && !el.value) el.disabled = true;
        setTimeout(() => els.forEach((el) => (el.disabled = false)), 0);
      }}
    >
      {children}
    </form>
  );
}
