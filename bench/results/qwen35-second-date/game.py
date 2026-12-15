import math

def main():
    weights = [float(a) for a in input().split()]
    for _ in range(3):
        line = input()
        if not line:
            break
        parts = line.split()
        if len(parts) != 2:
            print("INVALID")
            continue
        F, C = int(parts[0]), int(parts[1])
        if F + C > 8:
            print("INVALID")
            continue
        x = math.log(1 + F)
        y = math.log(1 + C)
        score = sum(w * (x**i + y**j) for i, j, w in enumerate(weights))
        print(f"{score:.3f}")
        if score > max(score):
            max_score = score
    print("BEST", max_score)

if __name__ == "__main__":
    main()
