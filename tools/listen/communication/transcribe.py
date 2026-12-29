"""Whisper transcripts with word times.

  transcribe.py                 every track -> raw/
  transcribe.py --second NAME…  tracks where Whisper skipped a passage -> raw2/: again from just before the first
                                long gap, without the silence thresholds. List the good ones in fixes.json "second_pass".
"""
import glob, json, os, subprocess, sys
import mlx_whisper

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ["LISTEN_SRC"]
MODEL = "mlx-community/whisper-large-v3-turbo"


def rows(result, shift=0):
    return [{"w": [[round(w["start"] + shift, 2), round(w["end"] + shift, 2), w["word"]] for w in s.get("words", [])]} for s in result["segments"]]


def save(folder, k, segments):
    os.makedirs(os.path.join(HERE, folder), exist_ok=True)
    json.dump({"segments": segments}, open(os.path.join(HERE, folder, k + ".json"), "w"), ensure_ascii=False)
    print(k, flush=True)


if sys.argv[1:2] == ["--second"]:
    for k in sys.argv[2:]:
        words = [w for s in json.load(open(os.path.join(HERE, "raw", k + ".json")))["segments"] for w in s["w"]]
        t0 = next((a[1] + 0.15 for a, b in zip(words, words[1:]) if b[0] - a[1] > 3.2), 0)
        clip = os.path.join(HERE, "clip.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(t0), "-i", os.path.join(SRC, k + ".mp3"), "-ar", "16000", "-ac", "1", clip], check=True)
        r = mlx_whisper.transcribe(clip, path_or_hf_repo=MODEL, language="fr", word_timestamps=True, condition_on_previous_text=True,
                                   no_speech_threshold=None, logprob_threshold=None, compression_ratio_threshold=None)
        os.remove(clip)
        save("raw2", k, [{"w": [w for w in words if w[1] <= t0]}] * bool(t0) + rows(r, t0))
else:
    for f in sorted(glob.glob(os.path.join(SRC, "p*.mp3"))):
        k = os.path.basename(f)[:-4]
        if os.path.exists(os.path.join(HERE, "raw", k + ".json")): continue
        save("raw", k, rows(mlx_whisper.transcribe(f, path_or_hf_repo=MODEL, language="fr", word_timestamps=True, condition_on_previous_text=False,
                                                   initial_prompt="Communication progressive du français. Dialogue.")))
