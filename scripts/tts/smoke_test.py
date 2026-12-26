"""Records one sentence of each speaker, to show that the packages and the speech model work together."""

import subprocess
import sys
from pathlib import Path

from generate import record

# The names start with a seed like those of the real recordings
MOUSE = ('Hallo! Ich bin Pippa.', '00000001-mouse.mp3')
RAVEN = ('Krah! Ich bin der Rabe.', '00000002-raven.mp3')


def seconds(file: Path) -> float:
    command = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(file)]
    return float(subprocess.check_output(command))


def main() -> None:
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    clips = [MOUSE, RAVEN]
    record(clips, {RAVEN[0]}, {text: text for text, _ in clips}, folder)
    for text, name in clips:
        length = seconds(folder / name)
        if not 1 < length < 6:
            raise SystemExit(f'{name} lasts {length:.1f} s, which does not fit its text: {text}')


if __name__ == '__main__':
    main()
