# Second Date gameplay pilot (dating-play)

On December 14, 2026, SmallCode 1.6.0 ran one local trial with Granite
4.1 3B Q3_K_S served by llama.cpp with a 5,120-token context. The harness
stopped SmallCode at 180 seconds after one tool call. It graded the valid
file on disk at the deadline. The agent might have revised it with more time.

Bundles list flowers, candy and books in order.

| Date | Granite | Best | Points |
|---|---|---|---:|
| Ari | 3,0,0 | 4,0,4 | 0.50 |
| Bea | 3,0,0 | 8,0,0 | 53.89 |
| Cam | 0,3,0 | 4,4,0 | 0.32 |
| Dev | 0,3,0 | 0,4,4 | 0.52 |

Granite averaged **13.81/100** with zero optimal choices. Giving everyone
eight flowers scores 25.75. Increasing each of Granite's choices from three
to eight units of the same gift would score 25.57. That would solve Bea's
round but still miss the complementary pairs in the other three rounds.

This is a single time-limited observation. See the [suite instructions](../README.md#playing-second-date)
to repeat it with the same timeout or allow more time.
