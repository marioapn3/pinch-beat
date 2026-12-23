"use client";

import { useEffect, useRef, useState } from "react";
import { audio } from "@/lib/audio";
import type { Settings } from "@/lib/store";
import { FINGERS, LANE_COLORS, tracker } from "@/lib/tracker";
import { Choice, Screen, Slider, useTracker } from "./shared";

type Props = { settings: Settings; update: (s: Partial<Settings>) => void; onBack: () => void };

export function CameraPanel({ settings, update }: Omit<Props, "onBack">) {
  const t = useTracker();
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices().then((all) => setCameras(all.filter((d) => d.kind === "videoinput" && d.deviceId)));
  }, [t.state]);
  return (
    <>
      <p role="status" className={`status ${t.state}`}>{t.message}{t.state === "ready" && (t.hand ? " · tangan terbaca" : " · tunjukkan satu tangan")}</p>
      {t.state !== "ready" && (
        <button className="btn big primary" disabled={t.state === "starting"} onClick={() => tracker.start(settings.camera)}>
          {t.state === "error" ? "Coba lagi" : "Nyalakan kamera"}
        </button>
      )}
      {cameras.length > 1 && (
        <Choice label="Kamera" value={settings.camera || cameras[0].deviceId}
          options={cameras.map((c, i) => [c.deviceId, c.label || `Kamera ${i + 1}`] as const)}
          onChange={(camera) => { update({ camera }); tracker.start(camera); }} />
      )}
    </>
  );
}

export function FingerLamps({ counts }: { counts?: number[] }) {
  const t = useTracker();
  const active = t.lane === null ? -1 : t.toLane(t.lane);
  return (
    <div className="lamps">
      {[0, 1, 2, 3].map((lane) => (
        <div key={lane} className={active === lane ? "lamp on" : "lamp"} style={{ ["--c" as string]: LANE_COLORS[lane] }}>
          {FINGERS[t.toLane(lane)]}
          {counts && <strong>{counts[lane]}</strong>}
        </div>
      ))}
    </div>
  );
}

const BEAT = 0.6;

/** Metronome tap test: the median gap between click and pinch becomes the input offset. */
function Latency({ settings, update }: Omit<Props, "onBack">) {
  const [message, setMessage] = useState("Cubit jari mana saja (atau tekan Spasi) tepat di setiap bunyi.");
  const [running, setRunning] = useState(false);
  const dot = useRef<HTMLDivElement>(null);
  const stop = useRef(() => {});
  const visual = useRef(settings.visualOffset);
  visual.current = settings.visualOffset;

  useEffect(() => {
    // the dot touches the centre line on every beat of the audio clock
    let frame = 0;
    const move = () => {
      frame = requestAnimationFrame(move);
      const phase = (((audio.ctx?.currentTime ?? 0) - visual.current / 1000) / BEAT) % 1;
      if (dot.current) dot.current.style.left = `${((phase + 1.5) % 1) * 100}%`;
    };
    move();
    return () => {
      cancelAnimationFrame(frame);
      stop.current();
    };
  }, []);

  async function start() {
    stop.current();
    await audio.unlock();
    audio.stopMusic();
    setRunning(true);
    const first = Math.ceil((audio.ctx.currentTime + 0.5) / BEAT) * BEAT;
    const gaps: number[] = [];
    let beat = 0;
    const timer = setInterval(() => {
      // only schedules the click sound; timing is read from the audio clock
      if (audio.ctx.currentTime >= first + beat * BEAT - 0.02) {
        audio.sfx(beat < 4 ? "count" : "go");
        beat++;
      }
      if (beat > 14) finish();
    }, 10);
    const tap = () => {
      const since = audio.ctx.currentTime - first - 4 * BEAT;
      if (since < -BEAT / 2) return;
      gaps.push(since - Math.round(since / BEAT) * BEAT);
      setMessage(`Terekam ${gaps.length} ketukan…`);
    };
    const offPinch = tracker.onPinch((e) => e.type === "press" && tap());
    const key = (e: KeyboardEvent) => e.code === "Space" && !e.repeat && (e.preventDefault(), tap());
    addEventListener("keydown", key);
    stop.current = () => {
      clearInterval(timer);
      offPinch();
      removeEventListener("keydown", key);
    };
    function finish() {
      stop.current();
      setRunning(false);
      if (gaps.length < 5) return setMessage("Terlalu sedikit ketukan terekam. Coba lagi.");
      const ms = Math.round((gaps.sort((a, b) => a - b)[gaps.length >> 1] * 1000) / 10) * 10;
      const inputOffset = Math.max(0, Math.min(400, ms));
      update({ inputOffset });
      setMessage(`Selesai: koreksi input diset ke ${inputOffset} ms.`);
    }
    setMessage("Dengarkan 4 bunyi, lalu cubit di setiap bunyi berikutnya.");
  }

  return (
    <div className="panel">
      <h2>Latency</h2>
      <p role="status">{message}</p>
      <button className="btn" disabled={running} onClick={start}>{running ? "Berjalan…" : "Mulai tes audio"}</button>
      <Slider label="Koreksi input" value={settings.inputOffset} min={0} max={400} step={10} show={(v) => `${v} ms`} onChange={(inputOffset) => update({ inputOffset })} />
      <Slider label="Koreksi visual" value={settings.visualOffset} min={-150} max={150} step={10} show={(v) => `${v} ms`} onChange={(visualOffset) => update({ visualOffset })} />
      <p className="hint">Visual: saat tes berjalan, geser sampai titik menyentuh garis tepat saat bunyi.</p>
      <div className="ruler"><div ref={dot} /></div>
    </div>
  );
}

export function Calibration(p: Props & { onContinue: () => void }) {
  const [counts, setCounts] = useState([0, 0, 0, 0]);
  useEffect(() => tracker.onPinch((e) => {
    if (e.type !== "press") return;
    audio.sfx("hit");
    setCounts((c) => c.map((n, i) => (i === e.lane ? n + 1 : n)));
  }), []);
  return (
    <Screen title="Calibration" onBack={p.onBack}>
      <div className="columns">
        <div className="panel">
          <h2>Kamera & jari</h2>
          <CameraPanel {...p} />
          <p>Tempelkan jempol ke tiap jari. Angka harus naik 1 setiap cubitan.</p>
          <FingerLamps counts={counts} />
          <Slider label="Sensitivitas" value={p.settings.sensitivity} min={0.6} max={1.6} step={0.05} show={(v) => `${Math.round(v * 100)}%`} onChange={(sensitivity) => p.update({ sensitivity })} />
          <Choice label="Urutan lane" value={p.settings.reverseLanes ? 1 : 0} options={[[0, "Telunjuk di kiri"], [1, "Kelingking di kiri"]]} onChange={(v) => p.update({ reverseLanes: v === 1 })} />
          <p className="hint">Tangan kiri atau kanan sama-sama bisa. Pilih urutan yang terasa natural.</p>
        </div>
        <Latency {...p} />
      </div>
      <button className="btn big primary" onClick={p.onContinue}>Lanjut ke lagu</button>
    </Screen>
  );
}

export function Tutorial(p: Props) {
  const [step, setStep] = useState(0);
  const t = useTracker();
  useEffect(() => {
    let held = 0;
    const off = tracker.onPinch((e) => {
      if (step < 4 && e.type === "press" && e.lane === tracker.toLane(step)) (audio.sfx("perfect"), setStep(step + 1));
      if (step === 4 && e.type === "press") held = performance.now();
      if (step === 4 && e.type === "release" && performance.now() - held > 1000) (audio.sfx("clear"), setStep(5));
    });
    return off;
  }, [step]);
  const text = step < 4 ? `Cubit jempol + ${FINGERS[step].toLowerCase()}, lalu lepas.`
    : step === 4 ? "Hold note: cubit jari mana saja, tahan 1 detik, lalu lepas."
    : "Siap main! Not turun di lane; cubit saat menyentuh garis. Not panjang harus ditahan.";
  return (
    <Screen title="Tutorial" onBack={p.onBack}>
      <div className="panel narrow">
        <CameraPanel {...p} />
        <h2>Langkah {Math.min(step + 1, 6)} / 6</h2>
        <p role="status" className="lead">{text}</p>
        <FingerLamps />
        {t.state === "ready" && step < 5 && <button className="btn ghost" onClick={() => setStep(step + 1)}>Lewati langkah</button>}
        {step === 5 && <button className="btn big primary" onClick={p.onBack}>Selesai</button>}
      </div>
    </Screen>
  );
}
