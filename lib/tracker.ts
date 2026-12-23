// Camera + MediaPipe, outside React so detection never re-renders the UI. Video never leaves the browser.
import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import { detectPinch } from "./pinch.ts";

const MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const BONES = [0, 1, 2, 3, 4, 0, 5, 6, 7, 8, 5, 9, 10, 11, 12, 9, 13, 14, 15, 16, 13, 17, 18, 19, 20, 0, 17];
export const LANE_COLORS = ["#3ddc84", "#ff5d5d", "#ffd23f", "#4ea8ff"];
export const FINGERS = ["Telunjuk", "Tengah", "Manis", "Kelingking"];

export type PinchEvent = { type: "press" | "release"; lane: number };

class Tracker {
  state: "off" | "starting" | "ready" | "error" = "off";
  message = "Kamera mati";
  hand = false;
  lane: number | null = null; // finger currently pinched
  sensitivity = 1;
  reverse = false;
  video?: HTMLVideoElement;
  overlay?: HTMLCanvasElement;

  private stream?: MediaStream;
  private landmarker?: HandLandmarker;
  private frame = 0;
  private run = 0;
  private changes = new Set<() => void>();
  private pinches = new Set<(e: PinchEvent) => void>();
  private lastSeen = 0;
  private lastPress = [0, 0, 0, 0];

  /** Notified when state, hand presence or pinched finger changes. */
  subscribe = (fn: () => void) => (this.changes.add(fn), () => void this.changes.delete(fn));
  onPinch(fn: (e: PinchEvent) => void) {
    this.pinches.add(fn);
    return () => void this.pinches.delete(fn);
  }
  /** Lane on screen for a finger (0 = index). */
  toLane = (finger: number) => (this.reverse ? 3 - finger : finger);

  snapshot = () => `${this.state}|${this.message}|${this.hand}|${this.lane}`;
  private changed() {
    this.changes.forEach((fn) => fn());
  }
  private emit(type: PinchEvent["type"], finger: number) {
    const lane = this.toLane(finger);
    this.pinches.forEach((fn) => fn({ type, lane }));
  }

  async start(deviceId = "") {
    const id = (this.stop(), this.run);
    this.state = "starting";
    this.message = "Minta akses kamera...";
    this.changed();
    try {
      if (!navigator.mediaDevices) throw new Error("Kamera butuh localhost atau HTTPS");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, ...(deviceId ? { deviceId: { ideal: deviceId } } : { facingMode: "user" }) },
      });
      if (id !== this.run) return stream.getTracks().forEach((t) => t.stop());
      this.stream = stream;
      stream.getVideoTracks()[0].onended = () => this.fail("Kamera terputus");
      const video = this.video!;
      video.srcObject = stream;
      await video.play();
      this.message = "Memuat model tangan...";
      this.changed();
      const files = await FilesetResolver.forVisionTasks("/wasm");
      const landmarker = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
        runningMode: "VIDEO",
        numHands: 1,
      });
      if (id !== this.run) return landmarker.close();
      this.landmarker = landmarker;
      this.state = "ready";
      this.message = "Kamera siap";
      this.changed();
      this.loop();
    } catch (e) {
      if (id !== this.run) return;
      const err = e as Error;
      this.fail(
        err.name === "NotAllowedError" ? "Izin kamera ditolak. Izinkan lewat ikon di address bar, lalu coba lagi."
        : err.name === "NotFoundError" ? "Kamera tidak ditemukan."
        : `Kamera gagal: ${err.message}`,
      );
    }
  }

  private fail(message: string) {
    this.stop();
    this.state = "error";
    this.message = message;
    this.changed();
  }

  stop() {
    this.run++;
    cancelAnimationFrame(this.frame);
    this.stream?.getTracks().forEach((t) => ((t.onended = null), t.stop()));
    this.stream = undefined;
    this.landmarker?.close();
    this.landmarker = undefined;
    this.setLane(null);
    this.hand = false;
    this.state = "off";
    this.message = "Kamera mati";
    this.changed();
  }

  private setLane(next: number | null, silent = false) {
    if (next === this.lane) return;
    if (this.lane !== null) this.emit("release", this.lane);
    this.lane = next;
    // debounce: a finger that just fired cannot fire again within 90ms
    if (next !== null && !silent && performance.now() - this.lastPress[next] > 90) {
      this.lastPress[next] = performance.now();
      this.emit("press", next);
    }
    this.changed();
  }

  private loop() {
    const video = this.video!;
    let seen = -1;
    const tick = () => {
      this.frame = requestAnimationFrame(tick);
      if (video.currentTime === seen || !this.landmarker) return; // no new camera frame
      seen = video.currentTime;
      const result = this.landmarker.detectForVideo(video, performance.now());
      const world = result.worldLandmarks[0];
      const now = performance.now();
      this.draw(result.landmarks[0]);
      if (world) {
        // a hand that reappears already pinching must let go first, so re-acquiring never fires a note
        const reacquired = now - this.lastSeen > 300;
        this.lastSeen = now;
        if (!this.hand) {
          this.hand = true;
          this.changed();
        }
        this.setLane(detectPinch(world, this.lane, this.sensitivity), reacquired);
      } else if (now - this.lastSeen > 200) {
        // short dropouts keep a held note alive
        this.setLane(null);
        if (this.hand) {
          this.hand = false;
          this.changed();
        }
      }
    };
    tick();
  }

  private draw(points?: { x: number; y: number }[]) {
    const c = this.overlay;
    if (!c) return;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    if (!points) return;
    const color = this.lane === null ? "#fff" : LANE_COLORS[this.toLane(this.lane)];
    g.strokeStyle = color;
    g.lineWidth = 3;
    g.beginPath();
    BONES.forEach((p, i) => g[i ? "lineTo" : "moveTo"](points[p].x * c.width, points[p].y * c.height));
    g.stroke();
    [4, 8, 12, 16, 20].forEach((tip, i) => {
      g.fillStyle = i ? LANE_COLORS[this.toLane(i - 1)] : "#fff";
      g.beginPath();
      g.arc(points[tip].x * c.width, points[tip].y * c.height, 9, 0, Math.PI * 2);
      g.fill();
    });
  }
}
export const tracker = new Tracker();
