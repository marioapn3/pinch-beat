"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { tracker } from "@/lib/tracker";

export const useTracker = () => {
  useSyncExternalStore(tracker.subscribe, tracker.snapshot, () => "off|||");
  return tracker;
};

/** Phone or tablet: the main pointer is a finger. A laptop with a touchscreen stays "fine". */
export const isTouch = () => matchMedia("(pointer: coarse)").matches;

export function Screen({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <section className="screen">
      <header>
        <button className="btn ghost" onClick={onBack}>‹ Kembali</button>
        <h1>{title}</h1>
      </header>
      {children}
    </section>
  );
}

export function Choice<T extends string | number>(p: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="field">
      <span>{p.label}</span>
      <div className="segments" role="group" aria-label={p.label}>
        {p.options.map(([value, text]) => (
          <button key={value} className="btn seg" aria-pressed={p.value === value} onClick={() => p.onChange(value)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export function Slider(p: { label: string; value: number; min: number; max: number; step: number; show: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="field">
      <span>{p.label}</span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(+e.target.value)} />
      <output>{p.show(p.value)}</output>
    </label>
  );
}

export const Toggle = (p: { label: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Choice label={p.label} value={p.value ? 1 : 0} options={[[1, "On"], [0, "Off"]]} onChange={(v) => p.onChange(v === 1)} />
);

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
