import time
import json
import os
import sys
from faster_whisper import WhisperModel

audio_path = r"c:\Users\Tommy\Desktop\proyecto niños TDAH\recursos\Juegos serios apk-20260908T025245Z-1-001\audio reunion recortado .mp3"
out_txt = r"c:\Users\Tommy\Desktop\proyecto niños TDAH\recursos\transcripcion_reunion.txt"
out_json = r"c:\Users\Tommy\Desktop\proyecto niños TDAH\recursos\transcripcion_reunion.json"

print(f"Starting transcription of meeting audio: {audio_path}")
start_time = time.time()

model = WhisperModel("base", device="cpu", compute_type="int8", cpu_threads=8)
print("Base model loaded into CPU (8 threads). Transcribing with VAD filter...")

segments, info = model.transcribe(
    audio_path,
    language="es",
    beam_size=1,
    vad_filter=True,
    vad_parameters=dict(min_silence_duration_ms=400)
)

print(f"Detected language: {info.language} ({info.language_probability:.2f})")
print(f"Audio duration: {info.duration:.2f}s ({info.duration/60:.2f} min)")

results = []
with open(out_txt, "w", encoding="utf-8") as f_txt:
    for i, segment in enumerate(segments):
        m, s = divmod(segment.start, 60)
        h, m = divmod(m, 60)
        time_str = f"[{int(h):02d}:{int(m):02d}:{segment.start%60:05.2f} -> {int(segment.end//3600):02d}:{int((segment.end%3600)//60):02d}:{segment.end%60:05.2f}]"
        line = f"{time_str} {segment.text.strip()}\n"
        f_txt.write(line)
        f_txt.flush()
        
        results.append({
            "start": segment.start,
            "end": segment.end,
            "text": segment.text.strip()
        })
        
        if (i + 1) % 25 == 0:
            pct = (segment.end / info.duration) * 100
            elapsed = time.time() - start_time
            print(f"Progress: {pct:.1f}% ({segment.end/60:.1f}/{info.duration/60:.1f} min) | Segments: {len(results)} | Elapsed: {elapsed:.1f}s")
            sys.stdout.flush()

with open(out_json, "w", encoding="utf-8") as f_json:
    json.dump(results, f_json, ensure_ascii=False, indent=2)

total_elapsed = time.time() - start_time
print(f"COMPLETE! Transcribed {len(results)} segments in {total_elapsed:.1f} seconds ({total_elapsed/60:.2f} min).")
