import sys

# Read hidden weights from first line
weights = list(map(float, input().split()))

best_score = -float('inf')
valid_guesses = 0

for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    
    try:
        F, C = map(int, line.split())
        if F < 0 or C < 0 or F + C > 8:
            print("INVALID")
            continue
        
        x = 1.0 + F
        y = 1.0 + C
        score = weights[0] * (1.0 * x) + weights[1] * (1.0 * y) + weights[2] * (x * x) + weights[3] * (y * y) + weights[4] * (x * y)
        
        if score > best_score:
            best_score = score
        valid_guesses += 1
        
        if valid_guesses == 3:
            print(f"BEST {best_score:.3f}")
            break
    except ValueError:
        print("INVALID")