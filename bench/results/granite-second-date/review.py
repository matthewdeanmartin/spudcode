import math


def main():
    # read weights
    try:
        a, b, c, d, e = map(float, input().split())
    except Exception:
        return

    best_score = -1
    valid_guesses = 0

    while valid_guesses < 3:
        guess = input().split()
        if len(guess) != 2:
            print('INVALID')
            continue
        try:
            F, C = int(guess[0]), int(guess[1])
            if F < 0 or C < 0 or F + C > 8:
                print('INVALID')
                continue
        except Exception:
            print('INVALID')
            continue
        # compute score
        x = math.log(1 + F)
        y = math.log(1 + C)
        score = a * x + b * y + c * x * x + d * y * y + e * x * y
        if score > best_score:
            best_score = score
        valid_guesses += 1
        if valid_guesses == 3:
            print('BEST {:.3f}'.format(best_score))
            return

    if __name__ == '__main__':
        main()
