import math
import sys

def main():
    line = sys.stdin.readline()
    if not line:
        return
    a, b, c, d, e = map(float, line.split())
    best = -float('inf')
    for _ in range(3):
        guess = sys.stdin.readline()
        if not guess:
            return
        parts = guess.split()
        if len(parts) < 2:
            print("INVALID")
            continue
        try:
            f, k = int(parts[0]), int(parts[1])
        except ValueError:
            print("INVALID")
            continue
        if f < 0 or k < 0 or f + k > 8:
            print("INVALID")
            continue
        x = math.log(1 + f)
        y = math.log(1 + k)
        score = a * x + b * y + c * x * x + d * y * y + e * x * y
        print(f"{score:.3f}")
        if score > best:
            best = score
    print(f"BEST {best:.3f}")

if __name__ == "__main__":
    main()
