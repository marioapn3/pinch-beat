// Canvas highway: perspective lanes, notes, receptors, particles and HUD.
import { DIFFICULTIES } from "./chart.ts";
import { accuracy, multiplier, type Judge, type Run } from "./game.ts";
import { LANE_COLORS } from "./tracker.ts";

type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
const JUDGE_COLOR: Record<Judge, string> = { PERFECT: "#fff27a", GREAT: "#6dffb0", GOOD: "#7ac8ff", MISS: "#ff5d5d" };

export type View = {
  run: Run; t: number; duration: number; travel: number; // seconds a note is on screen
  level: number; pressed: boolean[]; labels: string[]; keys: string[];
  accent: string; accent2: string; flat: boolean; touch: boolean; camera: boolean; low: boolean; reduced: boolean; fps: number | null;
};

export class Highway {
  private sparks: Spark[] = [];
  private flash = [0, 0, 0, 0];
  private popup?: { judge: Judge; age: number };
  private milestone?: { combo: number; age: number };
  private shake = 0;
  private shown = 0; // animated score
  private bump = 0;
  private w = 0;
  // canvas cannot read CSS variables, so resolve the next/font family names once
  private font = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name) || "sans-serif";
  private display = this.font("--display");
  private body = this.font("--body");
  private h = 0;
  private flat = false;
  private touch = false;

  /** Lane under a canvas x position, or null beside the highway. */
  laneAt(px: number) {
    const lane = Math.floor((px - this.x(0, 1)) / (this.x(1, 1) - this.x(0, 1)));
    return lane >= 0 && lane < 4 ? lane : null;
  }

  hit(lane: number, judge: Judge, combo: number, v: { low: boolean; reduced: boolean }) {
    this.popup = { judge, age: 0 };
    this.bump = 1;
    this.flash[lane] = 1;
    if (combo && combo % 25 === 0) this.milestone = { combo, age: 0 };
    if (v.reduced) return;
    const x = this.x(lane + 0.5, 1);
    for (let i = 0; i < (v.low ? 8 : judge === "PERFECT" ? 28 : 16); i++) {
      const a = -Math.PI * Math.random();
      const speed = 150 + Math.random() * 420;
      this.sparks.push({ x, y: this.line(), vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 1, color: LANE_COLORS[lane] });
    }
    this.sparks.splice(0, this.sparks.length - (v.low ? 60 : 320));
  }

  miss(reduced: boolean) {
    this.popup = { judge: "MISS", age: 0 };
    if (!reduced) this.shake = 1;
  }

  private line = () => (this.flat ? this.h - Math.max(110, Math.min(190, this.h * 0.16)) : this.h * 0.84);
  private top = () => (this.flat ? 0 : this.h * 0.12);
  /** depth 0 = horizon, 1 = hit line */
  private y = (depth: number) => this.top() + (this.line() - this.top()) * depth;
  private scale = (depth: number) => (this.flat ? 1 : 0.3 + 0.7 * depth);
  private x(lane: number, depth: number) {
    // fingers need wide lanes: edge to edge on a phone
    const width = this.touch ? Math.min(this.w, 720) : Math.min(this.w * 0.92, this.flat ? 440 : 720);
    return this.w / 2 + (lane - 2) * (width / 4) * this.scale(depth);
  }

  draw(g: CanvasRenderingContext2D, w: number, h: number, v: View, dt: number) {
    this.w = w;
    this.h = h;
    this.flat = v.flat;
    this.touch = v.touch;
    const { run } = v;
    g.save();
    g.clearRect(0, 0, w, h);

    // backdrop pulses with the music
    const glow = g.createRadialGradient(w / 2, this.top(), 10, w / 2, this.top(), Math.max(w, h));
    glow.addColorStop(0, v.accent + (v.reduced ? "22" : Math.round(30 + v.level * 110).toString(16).padStart(2, "0")));
    glow.addColorStop(0.55, "#0b0718");
    glow.addColorStop(1, "#04030a");
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    if (this.shake > 0) {
      g.translate((Math.random() - 0.5) * 12 * this.shake, (Math.random() - 0.5) * 12 * this.shake);
      this.shake = Math.max(0, this.shake - dt * 5);
    }

    const bottom = this.flat ? 1.3 : 1.19;
    const quad = (from: number, to: number) => {
      g.beginPath();
      g.moveTo(this.x(from, 0), this.y(0));
      g.lineTo(this.x(to, 0), this.y(0));
      g.lineTo(this.x(to, bottom), this.y(bottom));
      g.lineTo(this.x(from, bottom), this.y(bottom));
      g.closePath();
    };
    g.fillStyle = "rgba(8,6,20,0.85)";
    quad(0, 4);
    g.fill();
    for (let lane = 0; lane < 4; lane++) {
      const lit = Math.max(this.flash[lane], v.pressed[lane] ? 0.75 : 0);
      if (lit > 0) {
        const beam = g.createLinearGradient(0, this.y(0), 0, this.line());
        beam.addColorStop(0, LANE_COLORS[lane] + "00");
        beam.addColorStop(1, LANE_COLORS[lane] + Math.round(lit * 120).toString(16).padStart(2, "0"));
        g.fillStyle = beam;
        quad(lane, lane + 1);
        g.fill();
      }
      this.flash[lane] = Math.max(0, this.flash[lane] - dt * 4);
    }
    g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      g.strokeStyle = i === 0 || i === 4 ? v.accent2 : "rgba(255,255,255,0.12)";
      g.beginPath();
      g.moveTo(this.x(i, 0), this.y(0));
      g.lineTo(this.x(i, bottom), this.y(bottom));
      g.stroke();
    }
    // moving floor lines give the sense of speed
    if (!v.reduced) {
      g.strokeStyle = "rgba(255,255,255,0.07)";
      for (let i = 0; i < 6; i++) {
        const depth = (i / 6 + v.t / v.travel) % 1;
        const d = (depth + 1) % 1;
        g.beginPath();
        g.moveTo(this.x(0, d), this.y(d));
        g.lineTo(this.x(4, d), this.y(d));
        g.stroke();
      }
    }
    const unit = (this.x(1, 1) - this.x(0, 1)) * 0.36;
    if (this.flat) this.flatPads(g, v);
    else this.roundPads(g, v, unit);

    // far notes first
    for (let i = run.notes.length - 1; i >= 0; i--) {
      const n = run.notes[i];
      if (n.state === "done") continue;
      const head = n.state === "hold" ? 1 : 1 - (n.time - v.t) / v.travel;
      if (head < 0) continue;
      const color = LANE_COLORS[n.lane];
      if (n.dur) {
        const tail = Math.max(0, 1 - (n.time + n.dur - v.t) / v.travel);
        const half = (d: number) => unit * 0.34 * this.scale(d);
        const x = (d: number) => this.x(n.lane + 0.5, d);
        g.fillStyle = color + (n.state === "hold" ? "cc" : "66");
        g.beginPath();
        g.moveTo(x(tail) - half(tail), this.y(tail));
        g.lineTo(x(tail) + half(tail), this.y(tail));
        g.lineTo(x(head) + half(head), this.y(head));
        g.lineTo(x(head) - half(head), this.y(head));
        g.fill();
      }
      if (this.flat) {
        const width = this.x(1, 1) - this.x(0, 1) - 4;
        g.fillStyle = color;
        g.fillRect(this.x(n.lane, 1) + 2, this.y(head) - 14, width, 28);
        continue;
      }
      const s = this.scale(head);
      const x = this.x(n.lane + 0.5, head);
      if (!v.low) [g.shadowColor, g.shadowBlur] = [color, 22];
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, this.y(head), unit * s, unit * 0.42 * s, 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(x, this.y(head) - unit * 0.07 * s, unit * 0.55 * s, unit * 0.17 * s, 0, 0, Math.PI * 2);
      g.fill();
    }

    this.sparks = this.sparks.filter((p) => (p.life -= dt * 2.2) > 0);
    for (const p of this.sparks) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
      g.globalAlpha = p.life;
      g.fillStyle = p.color;
      g.fillRect(p.x, p.y, 4, 4);
    }
    g.globalAlpha = 1;
    this.hud(g, v, dt);
    g.restore();
  }

  private roundPads(g: CanvasRenderingContext2D, v: View, unit: number) {
    g.strokeStyle = "#fff";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(this.x(0, 1), this.line());
    g.lineTo(this.x(4, 1), this.line());
    g.stroke();
    for (let lane = 0; lane < 4; lane++) {
      const x = this.x(lane + 0.5, 1);
      const on = v.pressed[lane];
      g.strokeStyle = LANE_COLORS[lane];
      g.fillStyle = on ? LANE_COLORS[lane] : "rgba(0,0,0,0.55)";
      g.lineWidth = 4;
      if (!v.low) [g.shadowColor, g.shadowBlur] = [LANE_COLORS[lane], on ? 40 : 12];
      g.beginPath();
      g.ellipse(x, this.line(), unit * (on ? 1.12 : 1), unit * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = on ? "#fff" : "#aeb4d6";
      g.textAlign = "center";
      g.font = `600 ${Math.max(11, Math.min(16, unit * 0.34))}px ${this.body}`;
      g.fillText(v.labels[lane].toUpperCase(), x, this.line() + unit * 0.45 + 20);
      if (!v.touch) g.fillText(v.keys[lane], x, this.line() + unit * 0.45 + 38);
    }
  }

  /** Keyboard-rhythm-game deck: thick judge line, dark panel, one big rounded diamond per lane. */
  private flatPads(g: CanvasRenderingContext2D, v: View) {
    const lane = this.x(1, 1) - this.x(0, 1);
    const left = this.x(0, 1);
    const line = this.line();
    const panel = this.h - line;
    g.fillStyle = "#1a1a1c";
    g.fillRect(left, line, lane * 4, panel);
    g.fillStyle = "#cfcfd4";
    g.fillRect(left, line - 4, lane * 4, 9);
    const size = Math.min(lane * 0.62, panel * 0.55);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = "rgba(255,255,255,0.12)";
      if (i) g.fillRect(left + i * lane - 1, line, 2, panel);
      g.save();
      g.translate(left + (i + 0.5) * lane, line + panel * 0.45);
      g.rotate(Math.PI / 4);
      const side = (size / Math.SQRT2) * (v.pressed[i] ? 1.12 : 1);
      g.fillStyle = v.pressed[i] ? LANE_COLORS[i] : "#4a4a4e";
      g.beginPath();
      g.roundRect(-side / 2, -side / 2, side, side, side * 0.16);
      g.fill();
      g.restore();
      // camera players still need to know which finger is which
      if (!v.touch || v.camera) {
        g.fillStyle = LANE_COLORS[i];
        g.textAlign = "center";
        g.font = `600 12px ${this.body}`;
        g.fillText(v.labels[i].toUpperCase(), left + (i + 0.5) * lane, this.h - 28);
      }
    }
  }

  /** Judgment tally beside the lanes and an early/late error bar, flat view only. */
  private stats(g: CanvasRenderingContext2D, v: View) {
    const { counts, errors, difficulty } = v.run;
    const right = this.x(4, 1) + 24;
    g.font = `600 15px ${this.body}`;
    if (this.w - right > 140)
      (["PERFECT", "GREAT", "GOOD", "MISS"] as const).forEach((judge, i) => {
        const y = this.h * 0.45 + i * 24;
        g.fillStyle = JUDGE_COLOR[judge];
        g.textAlign = "left";
        g.fillText(judge, right, y);
        g.fillStyle = "#fff";
        g.textAlign = "right";
        g.fillText(String(counts[judge]), right + 120, y);
      });
    const [perfect, great, good] = DIFFICULTIES[difficulty].windows;
    const half = 130;
    const y = this.h - 14;
    for (const [window, color] of [[good, JUDGE_COLOR.GOOD], [great, JUDGE_COLOR.GREAT], [perfect, JUDGE_COLOR.PERFECT]] as const) {
      g.fillStyle = color;
      g.fillRect(this.w / 2 - (window / good) * half, y, (window / good) * half * 2, 5);
    }
    // last 12 hits, newest brightest
    errors.slice(-12).forEach((error, i, recent) => {
      g.globalAlpha = (i + 1) / recent.length;
      g.fillStyle = "#fff";
      g.fillRect(this.w / 2 + Math.max(-1, Math.min(1, error / good)) * half - 1, y - 6, 2, 17);
    });
    g.globalAlpha = 1;
  }

  private hud(g: CanvasRenderingContext2D, v: View, dt: number) {
    const { w, h } = this;
    const { run } = v;
    const text = (s: string, x: number, y: number, size: number, color = "#fff", align: CanvasTextAlign = "center") => {
      g.font = `800 ${size}px ${this.display}`;
      g.textAlign = align;
      g.fillStyle = color;
      g.fillText(s, x, y);
    };
    const bar = (x: number, y: number, width: number, height: number, part: number, color: string) => {
      g.fillStyle = "rgba(255,255,255,0.14)";
      g.fillRect(x, y, width, height);
      g.fillStyle = color;
      g.fillRect(x, y, width * Math.max(0, Math.min(1, part)), height);
    };
    bar(0, 0, w, 5, v.t / v.duration, v.accent2);

    this.shown = v.reduced ? run.score : this.shown + (run.score - this.shown) * Math.min(1, dt * 14);
    if (Math.abs(run.score - this.shown) < 2) this.shown = run.score;
    this.bump = Math.max(0, this.bump - dt * 6);
    const narrow = w < 640;
    text(String(Math.round(this.shown)).padStart(7, "0"), w - 16, 40, (narrow ? 20 : 30) + this.bump * 3, "#fff", "right");
    text(`${(accuracy(run) * 100).toFixed(1)}%`, w - 16, 66, 16, v.accent2, "right");
    text(`×${multiplier(run.combo)}`, w - 16, 94, 22, v.accent, "right");
    // stop short of the highway when there is room beside it
    const barWidth = narrow ? 110 : Math.max(110, Math.min(220, this.x(0, 1) - 32));
    text("ENERGY", 16, 62, 11, "#aeb4d6", "left");
    bar(16, 68, barWidth, 10, run.health / 100, run.health > 30 ? "#3ddc84" : "#ff5d5d");

    if (run.combo > 1) {
      text(String(run.combo), w / 2, h * 0.3, 54 + this.bump * 8);
      text("COMBO", w / 2, h * 0.3 + 22, 13, v.accent2);
    }
    if (this.popup) {
      const { judge, age } = this.popup;
      g.globalAlpha = Math.max(0, 1 - Math.max(0, age - 0.35) * 4);
      text(judge, w / 2, h * 0.52 - (v.reduced ? 0 : Math.min(age, 0.3) * 40), judge === "PERFECT" ? 36 : 30, JUDGE_COLOR[judge]);
      const error = run.errors.at(-1) ?? 0;
      const hint = judge === "MISS" ? "LATE" : judge === "PERFECT" ? "" : error < 0 ? "EARLY" : "LATE";
      if (v.flat && hint) text(hint, w / 2, h * 0.52 - 52, 14, "#ffb36b");
      this.popup.age += dt;
      g.globalAlpha = 1;
      if (age > 0.6) this.popup = undefined;
    }
    if (this.milestone) {
      const { combo, age } = this.milestone;
      g.globalAlpha = Math.max(0, 1 - age);
      text(`${combo} COMBO!`, w / 2, h * 0.42, 30 + age * 30, v.accent);
      g.globalAlpha = 1;
      if ((this.milestone.age += dt) > 1) this.milestone = undefined;
    }
    if (v.flat) this.stats(g, v);
    if (v.fps !== null) text(`${v.fps} FPS`, w - 16, h - 16, 12, "#aeb4d6", "right");
  }
}
