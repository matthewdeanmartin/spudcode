import sys
import math


def main():
    first = sys.stdin.readline()
    if not first:
        return
    a, b, c, d, e = map(float, first.split())
    best = None
    count = 0
    for line in sys.stdin:
        parts = line.split()
        try:
            if len(parts) != 2:
                raise ValueError
            F, C = int(parts[0]), int(parts[1])
            if F < 0 or C < 0 or F + C > 8:
                raise ValueError
        except ValueError:
            print("INVALID")
            continue
        x = math.log(1 + F)
        y = math.log(1 + C)
        s = a * x + b * y + c * x * x + d * y * y + e * x * y
        print(f"{s:.3f}")
        count += 1
        if best is None or s > best:
            best = s
        if count == 3:
            print(f"BEST {best:.3f}")
            return


if __name__ == "__main__":
    main()
