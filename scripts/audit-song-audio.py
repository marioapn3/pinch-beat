"""Compare every played MP3 with its source audio/stem mix. Requires numpy and ffmpeg.

This checks encoding/mixing alignment, not the artistic accuracy of the source chart.
"""
import json
import pathlib
import subprocess
import numpy as np


def envelope(files):
    args = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error"]
    for file in files:
        args += ["-i", str(file)]
    if len(files) > 1:
        args += ["-filter_complex", f"amix=inputs={len(files)}:duration=longest:normalize=0,alimiter=limit=0.95:level=false"]
    args += ["-ac", "1", "-ar", "4000", "-f", "f32le", "pipe:1"]
    pcm = np.frombuffer(subprocess.run(args, capture_output=True, check=True).stdout, dtype="<f4")
    frames = pcm[:len(pcm) // 40 * 40].reshape(-1, 40)
    energy = np.log1p(np.sqrt(np.mean(frames ** 2, axis=1)) * 100)
    return np.maximum(np.diff(energy), 0)


def alignment(reference, played):
    size = min(len(reference), len(played))
    reference, played = reference[:size], played[:size]
    scores = []
    for lag in range(-50, 51):
        a, b = (reference[-lag:], played[:size + lag]) if lag < 0 else (reference[:size - lag], played[lag:])
        a, b = a - a.mean(), b - b.mean()
        norm = np.linalg.norm(a) * np.linalg.norm(b)
        scores.append((float(np.dot(a, b) / norm) if norm else 0, lag * 10))
    return max(scores)


rows = json.loads(pathlib.Path("public/beatmaps/audit.json").read_text())
result = []
for row in rows:
    group, slug = row["id"].split("-", 1)
    folder = pathlib.Path("public/songs") / group / slug
    originals = sorted(folder.glob("original.*"))
    stems = sorted(p for p in folder.iterdir() if p.suffix in [".opus", ".ogg", ".wav"]
                   and p.stem in ["song", "guitar", "rhythm", "bass", "vocals", "keys", "drums", "drums_1", "drums_2", "drums_3", "drums_4"])
    reference = envelope(originals[:1] or stems)
    played = envelope([folder / "song.mp3"])
    correlation, lag_ms = alignment(reference, played)
    segments = []
    size = min(len(reference), len(played))
    for fraction in [0, 0.5, 0.9]:
        start = int((size - min(size, 2000)) * fraction)
        end = min(size, start + 2000)
        score, lag = alignment(reference[start:end], played[start:end])
        segments.append({"position": fraction, "lagMs": lag, "correlation": round(score, 4)})
    status = "aligned" if abs(lag_ms) <= 20 and correlation >= 0.85 else "review"
    item = {"id": row["id"], "status": status, "lagMs": lag_ms, "correlation": round(correlation, 4), "segments": segments}
    result.append(item)
    print(row["id"], status, "lag", lag_ms, "ms; correlation", round(correlation, 4), flush=True)
pathlib.Path("public/beatmaps/audio-audit.json").write_text(json.dumps(result, indent=2) + "\n")
