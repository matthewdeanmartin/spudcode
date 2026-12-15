import sys
import math

weights = list(map(float, sys.stdin.readline().split()))

best_score = -float('inf')

while True:
    try:
        line = sys.stdin.readline().strip()
        if not line:
            break
        parts = line.split()
        if len(parts) != 2:
            print('INVALID')
            continue
        F, C = map(int, parts)
        if F < 0 or C < 0 or F + C > 8:
            print('INVALID')
            continue
        score = (weights[0]*math.log1p(F) +
                 weights[1]*math.log1p(C) +
                 weights[2]*F**2 +
                 weights[3]*C**2 +
                 weights[4]*F*C)
        print(f"x={score:.3f}")
        if score > best_score:
            best_score = score
    except Exception:
        pass

if best_score > -float('inf'):
    print(f"BEST {best_score:.3f}")