"""Assemble STORM VS. STRAY (20s, 16:9 letterboxed) with anime VFX and subtitles.

Modes:
  --mode clips      Uses clips/shot_01.mp4 .. shot_08.mp4 (trims each to storyboard duration).
  --mode keyframes  Uses keyframes/shot_01.png .. shot_08.png (adds slow Ken Burns motion).

Effects applied automatically via ffmpeg:
  - Crisp 1280x720 24fps 16:9 output with subtle theatrical black letterboxing (top/bottom bars)
  - Impact flash frames (Shot 4 blast hit, Shot 6 hard cut into Cosmic Void)
  - Handheld camera shake on high-energy cuts (Shots 3, 4, 7)
  - Clean white outlined anime-style subtitles (ASS format)
  - Keeps clip audio if present in --mode clips; otherwise silent video track ready for music/SFX.
"""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
OUT_W, OUT_H, FPS = 1280, 720, 24
BAR_PX = 44  # subtle 16:9 theatrical letterbox bar height (top & bottom)


@dataclass(frozen=True)
class ShotSpec:
    idx: int
    dur: float
    subtitle: str
    shake: int  # 0=none, >0=shake px amplitude
    flash_in: str  # "none" | "white" | "invert"
    zoom_dir: str  # "in" | "out" | "hold"


SHOTS: list[ShotSpec] = [
    ShotSpec(1, 2.5, "", 0, "none", "in"),
    ShotSpec(2, 2.5, "Ek hi waar mein khatam karunga.", 0, "none", "in"),
    ShotSpec(3, 3.0, "Aasmaan cheerne wala... THUNDER COLLAPSE!", 6, "white", "in"),
    ShotSpec(4, 2.5, "", 12, "white", "out"),
    ShotSpec(5, 2.0, "", 0, "none", "hold"),
    ShotSpec(6, 2.5, "Meow.", 8, "invert", "in"),
    ShotSpec(7, 2.5, "Kya?! Sirf EK panje se?!", 7, "none", "in"),
    ShotSpec(8, 2.5, "TO BE CONTINUED...", 0, "white", "out"),
]


def fmt_ass_time(sec: float) -> str:
    cs = max(0, int(round(sec * 100)))
    h, rem = divmod(cs, 360000)
    m, rem = divmod(rem, 6000)
    s, c = divmod(rem, 100)
    return f"{h}:{m:02d}:{s:02d}.{c:02d}"


def write_ass_subtitles(ass_path: Path) -> None:
    lines = [
        "[Script Info]",
        "ScriptType: v4.00+",
        f"PlayResX: {OUT_W}",
        f"PlayResY: {OUT_H}",
        "ScaledBorderAndShadow: yes",
        "",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        # Clean anime-fansub white text with dark outline & soft drop shadow above bottom bar
        f"Style: Anime,Arial,34,&H00FFFFFF,&H0000FFFF,&H00000000,&H64000000,1,0,0,0,100,100,0.5,0,1,2.8,1.2,2,40,40,{BAR_PX + 20},1",
        f"Style: Title,Arial,30,&H00FFFFFF,&H0000FFFF,&H00000000,&H90000000,1,1,0,0,100,100,2.5,0,1,2.5,1.5,3,40,56,{BAR_PX + 22},1",
        "",
        "[Events]",
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ]
    t = 0.0
    for shot in SHOTS:
        if shot.subtitle:
            start = t + 0.15
            end = t + shot.dur - 0.12
            style = "Title" if shot.idx == 8 else "Anime"
            lines.append(
                f"Dialogue: 0,{fmt_ass_time(start)},{fmt_ass_time(end)},{style},,0,0,0,,{shot.subtitle}"
            )
        t += shot.dur
    ass_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def has_audio_stream(video_path: Path) -> bool:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        "a",
        "-show_entries",
        "stream=index",
        "-of",
        "csv=p=0",
        str(video_path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    return res.returncode == 0 and bool(res.stdout.strip())


def build_shot_filter(shot: ShotSpec, mode: str) -> str:
    frames = max(1, int(round(shot.dur * FPS)))
    parts: list[str] = []

    if mode == "keyframes":
        if shot.zoom_dir == "in":
            z = "min(zoom+0.0018,1.12)"
        elif shot.zoom_dir == "out":
            z = "if(lte(on,1),1.12,max(1.0,zoom-0.0018))"
        else:
            z = "1.02"
        parts.append(
            f"scale={OUT_W * 2}:{OUT_H * 2}:force_original_aspect_ratio=increase,"
            f"crop={OUT_W * 2}:{OUT_H * 2},"
            f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={OUT_W}x{OUT_H}:fps={FPS}"
        )
    else:
        pad = shot.shake * 2 if shot.shake > 0 else 0
        parts.append(
            f"scale={OUT_W + pad}:{OUT_H + pad}:force_original_aspect_ratio=increase,"
            f"crop={OUT_W + pad}:{OUT_H + pad},"
            f"fps={FPS}"
        )
        if shot.shake > 0:
            amp = shot.shake
            # Fast decaying anime impact shake over first 0.7s, gentle rumble after
            parts.append(
                f"crop={OUT_W}:{OUT_H}:"
                f"x='{amp}+{amp}*exp(-t*3.2)*sin(t*58)':"
                f"y='{amp}+{amp}*exp(-t*3.2)*cos(t*73)'"
            )

    if shot.flash_in == "white":
        # 2-frame impact white flash (~0.08s)
        parts.append("drawbox=x=0:y=0:w=iw:h=ih:color=white@0.88:t=fill:enable='lt(t,0.085)'")
    elif shot.flash_in == "invert":
        # 2-frame inverted B&W impact frame (~0.08s) on Cosmic Void hard cut
        parts.append("negate=enable='lt(t,0.085)'")

    parts.append("format=yuv420p")
    return ",".join(parts)


def run(cmd: list[str]) -> None:
    proc = subprocess.run(cmd)
    if proc.returncode != 0:
        sys.exit(proc.returncode)


def find_shot_file(src_dir: Path, idx: int, mode: str) -> Path | None:
    exts = (".mp4", ".mov", ".webm") if mode == "clips" else (".png", ".jpg", ".jpeg", ".webp")
    for ext in exts:
        candidate = src_dir / f"shot_{idx:02d}{ext}"
        if candidate.exists():
            return candidate
    return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["clips", "keyframes"], default="clips")
    parser.add_argument("--out", default=str(BASE_DIR / "out" / "storm_vs_stray_20s.mp4"))
    args = parser.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        sys.exit("ffmpeg and ffprobe must be installed and on PATH.")

    src_dir = BASE_DIR / ("clips" if args.mode == "clips" else "keyframes")
    shot_files: dict[int, Path] = {}
    missing: list[str] = []
    for s in SHOTS:
        found = find_shot_file(src_dir, s.idx, args.mode)
        if found is None:
            missing.append(str(src_dir / f"shot_{s.idx:02d}.*"))
        else:
            shot_files[s.idx] = found
    if missing:
        print("Missing input files:")
        for p in missing:
            print(f"  - {p}")
        sys.exit(1)

    tmp_dir = BASE_DIR / "out" / "_tmp"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    ass_path = tmp_dir / "subs.ass"
    write_ass_subtitles(ass_path)

    seg_paths: list[Path] = []
    any_audio = args.mode == "clips" and any(has_audio_stream(shot_files[s.idx]) for s in SHOTS)

    for shot in SHOTS:
        inp = shot_files[shot.idx]
        seg = tmp_dir / f"seg_{shot.idx:02d}.mp4"
        seg_paths.append(seg)
        vf = build_shot_filter(shot, args.mode)

        cmd = ["ffmpeg", "-y", "-v", "error"]
        if args.mode == "keyframes":
            cmd += ["-loop", "1", "-t", f"{shot.dur:.3f}", "-i", str(inp)]
        else:
            cmd += ["-t", f"{shot.dur:.3f}", "-i", str(inp)]

        if any_audio and not has_audio_stream(inp):
            cmd += ["-f", "lavfi", "-t", f"{shot.dur:.3f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
            cmd += ["-map", "0:v:0", "-map", "1:a:0", "-af", "apad"]
        elif any_audio:
            cmd += ["-map", "0:v:0", "-map", "0:a:0", "-af", f"apad=whole_dur={shot.dur:.3f}"]

        cmd += [
            "-vf", vf,
            "-t", f"{shot.dur:.3f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(FPS),
        ]
        if any_audio:
            cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2"]
        else:
            cmd += ["-an"]
        cmd.append(str(seg))
        print(f"Processing Shot {shot.idx:02d} ({shot.dur:.1f}s)...")
        run(cmd)

    concat_list = tmp_dir / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.as_posix()}'" for p in seg_paths) + "\n",
        encoding="utf-8",
    )

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    # Escape Windows colon & slashes for ffmpeg subtitles filter
    ass_escaped = ass_path.as_posix().replace(":", r"\:")
    final_vf = (
        f"drawbox=x=0:y=0:w=iw:h={BAR_PX}:color=black:t=fill,"
        f"drawbox=x=0:y=ih-{BAR_PX}:w=iw:h={BAR_PX}:color=black:t=fill,"
        f"ass='{ass_escaped}'"
    )
    final_cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "concat", "-safe", "0", "-i", str(concat_list),
        "-vf", final_vf,
        "-c:v", "libx264", "-preset", "medium", "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
    ]
    final_cmd += (["-c:a", "aac", "-b:a", "192k"] if any_audio else ["-an"])
    final_cmd.append(str(out_path))
    print(f"Rendering final video -> {out_path}")
    run(final_cmd)
    print(f"Done! Output: {out_path}")


if __name__ == "__main__":
    main()
