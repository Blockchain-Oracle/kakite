Three small models that run on the device. Nothing they hear leaves it.

| File | What it does | Whose | Licence |
|---|---|---|---|
| `turns.onnx` | Hears where one voice ends and another begins | [pyannote segmentation 3.0](https://huggingface.co/pyannote/segmentation-3.0), by Hervé Bredin | MIT |
| `prints.onnx` | Says how alike two voices are | [WeSpeaker CAM++, VoxCeleb](https://github.com/wenet-e2e/wespeaker) | CC BY 4.0 |
| `sounds.onnx` | Knows 521 sounds | YAMNet by Google, [as ONNX by audiojs](https://huggingface.co/audiojs/yamnet) | Apache 2.0 |

Changed by us: the numbers inside the first two are stored in half the size (16 bits), and made 32 again when they're opened. The answers are the same.
