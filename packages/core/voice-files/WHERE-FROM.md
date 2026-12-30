Three small models that run on the device. Nothing they hear leaves it.

| File | What it does | Whose | Licence |
|---|---|---|---|
| `turns.onnx` | Hears where one voice ends and another begins | [pyannote segmentation 3.0](https://huggingface.co/pyannote/segmentation-3.0), by Hervé Bredin | MIT |
| `prints.onnx` | Says how alike two voices are | [WeSpeaker CAM++, VoxCeleb](https://github.com/wenet-e2e/wespeaker) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `sounds.onnx` | Knows 521 sounds | YAMNet by Google, [as ONNX by audiojs](https://huggingface.co/audiojs/yamnet) | Apache 2.0 |

Changed by us: the numbers inside the first two are stored in half the size (16 bits), and made 32 again when they're opened. The answers are the same.

And the third one says one more thing now: besides the names, it gives the 1,024 numbers it has just before it decides on a name. Two sounds that are alike have numbers that are alike, and that's how somebody can teach Kakite their own door.

"Maybe angry" is a guess from the same 1,024 numbers. How much each of them counts (`src/hearing/anger.ts`) was learned from two collections of voices, and nothing of either is in Kakite:

- [CREMA-D](https://github.com/CheyneyComputerScience/CREMA-D), 91 actors saying the same sentences in different moods, by Cao, Cooper, Keutmann, Gur, Nenkova and Verma, under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
- Three meetings from the [AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
