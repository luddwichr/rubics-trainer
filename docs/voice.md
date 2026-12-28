# Voice

`public/audio/` holds one recording for each text of the mouse and the raven.
`src/app/clips.ts` says which one belongs to which text.
A test fails when a text has no recording.
After a change to a text, record what is new and listen to it:

```sh
npm run tts
```

This needs [uv](https://docs.astral.sh/uv/) and `ffmpeg`.
`npm run test:tts` only records one sentence of each speaker to `test-results/tts/`, to check the setup.
The first run downloads several GB for the speech model [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS).
The model runs on the processor, without a graphics card.
`scripts/tts/voice.json` pins it.
`voice.wav` and `raven.wav` are the samples whose voices it copies, for the mouse and the raven.
If the model pronounces a word wrongly, add how to spell it for the model under `pronunciations` in `voice.json`.
If a recording sounds wrong otherwise, count its text up under `retakes` in `voice.json` and run the command again.
