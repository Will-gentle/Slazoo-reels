# QA 036-brain-decides-first: FAIL

- ✅ hook_A: 78 (STRONG) 'Your free will might be running 7 seconds late.'
- ✅ hook_B: 78 (STRONG) 'A brain scan guessed your choice 7 seconds before you did.'
- ❌ beats: beats over 4.5 s: [2, 5, 7, 8, 10]; Beat 1 takes 3.3s to say. Cut it to 8 words or fewer, or the hook lands after the decision has been made.; Beat(s) 2, 3, 5, 7, 8, 10 run past 4s. Either split the line or change what is on screen inside it. A static frame is where people leave.; Loops: the last beat repeats "7, seconds" from the hook. Second watches are free reach.
- ✅ human: 71.2 PASS
- ✅ titles: over 6 words: none
- ✅ facts: sources: 7, numbers not in facts.md: none

## Variant A: PASS
- ✅ length: 44.8 s
- ✅ frames: black none, frozen from none
- ✅ audio: -14.0 LUFS, true peak -1.2 dBTP
- ✅ speech: word error rate 0.0%

## Variant B: PASS
- ✅ length: 45.4 s
- ✅ frames: black none, frozen from none
- ✅ audio: -14.0 LUFS, true peak -1.4 dBTP
- ✅ speech: word error rate 0.0%
