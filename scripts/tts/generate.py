# /// script
# requires-python = "==3.12.*"
# dependencies = ["qwen-tts==0.1.1", "torch==2.16.0", "torchaudio==2.11.1"]
#
# [[tool.uv.index]]
# name = "pytorch-cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
#
# [tool.uv.sources]
# torch = { index = "pytorch-cpu" }
# torchaudio = { index = "pytorch-cpu" }
# ///
"""Records every text of the mouse and the raven that has no recording yet, and removes recordings that are no longer needed."""

import json
import subprocess
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
DIST = HERE.parent.parent / 'dist'
AUDIO = DIST / 'audio'
BATCH = 8  # Clips made at the same time. More are faster, but need more memory.
MAX_SECONDS = 24
TOKENS_PER_SECOND = 12.5
LOUDNESS = 0.1  # Average level while the voice is speaking
PEAK = 0.9


def finish(wav: np.ndarray, rate: int) -> np.ndarray:
    """Cuts silence off both ends and brings every clip to the same loudness, without cutting off its peaks."""
    frame = rate // 50
    frames = wav[: len(wav) // frame * frame].reshape(-1, frame)
    level = np.sqrt((frames**2).mean(axis=1))
    voiced = np.flatnonzero(level > level.max() * 0.02)
    wav = wav[max(0, (voiced[0] - 4) * frame) : (voiced[-1] + 8) * frame]
    gain = min(LOUDNESS / np.sqrt((level[level > level.max() * 0.1] ** 2).mean()), PEAK / np.abs(wav).max())
    # A short pause at the end, because the next text may follow right away
    return np.concatenate([wav * gain, np.zeros(int(rate * 0.25))]).astype(np.float32)


def write_mp3(path: Path, wav: np.ndarray, rate: int) -> None:
    part = path.with_suffix('.part')
    command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-']
    command += ['-b:a', '48k', '-map_metadata', '-1', '-f', 'mp3', str(part)]
    subprocess.run(command, input=wav.tobytes(), check=True)
    part.rename(path)


def record(todo: list[tuple[str, str]], raven_texts: set[str], pronounced: dict[str, str]) -> None:
    import torch
    from qwen_tts import Qwen3TTSModel

    voice = json.loads((HERE / 'voice.json').read_text())
    model = Qwen3TTSModel.from_pretrained(
        voice['model'], revision=voice['revision'], device_map='cpu', dtype=torch.bfloat16, attn_implementation='sdpa'
    )
    # Each speaker has its own sample, so a batch never mixes their clips
    speakers = [
        ('voice.wav', voice['sampleText'], [clip for clip in todo if clip[0] not in raven_texts]),
        ('raven.wav', voice['ravenSampleText'], [clip for clip in todo if clip[0] in raven_texts]),
    ]
    for file, sample_text, clips in speakers:
        if not clips:
            continue
        sample = model.create_voice_clone_prompt(ref_audio=str(HERE / file), ref_text=sample_text)
        record_speaker(model, sample, clips, pronounced)


def record_speaker(model, sample, todo: list[tuple[str, str]], pronounced: dict[str, str]) -> None:
    import torch

    # Clips of about the same length together, because a batch takes as long as its longest clip
    todo = sorted(todo, key=lambda clip: len(clip[0]))
    for start in range(0, len(todo), BATCH):
        batch = todo[start : start + BATCH]
        began = time.time()
        torch.manual_seed(int(batch[0][1][:8], 16))
        wavs, rate = model.generate_voice_clone(
            text=[pronounced[text].replace('„', '').replace('“', '') for text, _ in batch],
            language=['German'] * len(batch),
            voice_clone_prompt=sample,
            max_new_tokens=int(MAX_SECONDS * TOKENS_PER_SECOND),
        )
        for (text, name), wav in zip(batch, wavs, strict=True):
            if len(wav) / rate > MAX_SECONDS - 1:
                raise SystemExit(f'This recording did not come to an end. Add a retake for its text: {text}')
            write_mp3(AUDIO / name, finish(wav, rate), rate)
            print(f'{name}  {text}')
        print(f'{start + len(batch)} of {len(todo)}, {time.time() - began:.0f} s', flush=True)


def main() -> None:
    spoken = json.loads(subprocess.check_output(['node', HERE / 'spoken.ts']))
    clips = spoken['clips']
    AUDIO.mkdir(exist_ok=True)
    todo = [(text, name) for text, name in clips.items() if not (AUDIO / name).exists()]
    if todo:
        record(todo, set(spoken['ravenTexts']), spoken['pronouncedTexts'])
    for file in AUDIO.iterdir():
        if file.name not in clips.values():
            file.unlink()
    module = DIST / 'js' / 'clips.js'
    module.write_text(
        '// The recording of every text of the mouse and the raven.'
        ' Made by scripts/tts/generate.py, do not change it by hand.\n\n'
        f'export const CLIPS = {json.dumps(clips, ensure_ascii=False)}\n'
    )
    subprocess.run(['npx', 'oxfmt', module], cwd=DIST.parent, check=True)


if __name__ == '__main__':
    main()
