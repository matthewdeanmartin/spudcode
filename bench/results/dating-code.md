# Second Date coding pilot

Granite 4.1 3B Q3_K_S wrote [this Python submission](granite-second-date/game.py)
from an empty workspace through SmallCode 1.6.0. The local llama.cpp server
had a 5,120-token context. The single run on December 14, 2026 finished in
476.1 seconds with one recorded tool call and a 600-second limit.

The program ran and printed the correct final best score for all seven
complete games. It passed **0/8** exact transcript checks. It omitted every
per-guess score, so the player could not use feedback to adjust later gifts.
Early EOF raised an uncaught EOFError.

A separate probe with weights (-1, -2, 0, 0, 0) and guesses (3,0), (0,5),
(6,1) printed BEST -1.000 instead of BEST -1.386. The initial maximum of
-1 exceeds every score in that game. This probe was outside the eight checks.

[Run the benchmark](../README.md#second-date) to repeat the trial.
