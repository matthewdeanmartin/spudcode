import math
import sys


def main():
    first = sys.stdin.readline()
    if not first:
        return
    try:
        a, b, c, d, e = map(float, first.split())
    except ValueError:
        return

    best = None
    valid = 0
    for line in sys.stdin:
        try:
            parts = line.split()
            if len(parts) != 2 or not all(
                part.lstrip("+-").isascii() and part.lstrip("+-").isdigit()
                for part in parts
            ):
                raise ValueError
            flowers, candy = map(int, parts)
            if flowers < 0 or candy < 0 or flowers + candy > 8:
                raise ValueError
        except ValueError:
            print("INVALID")
            continue

        x, y = math.log1p(flowers), math.log1p(candy)
        score = a * x + b * y + c * x * x + d * y * y + e * x * y
        print(f"{score:.3f}")
        best = score if best is None else max(best, score)
        valid += 1
        if valid == 3:
            print(f"BEST {best:.3f}")
            return


if __name__ == "__main__":
    main()
