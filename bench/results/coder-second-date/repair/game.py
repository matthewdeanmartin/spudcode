# game.py

import math

# Function to calculate the score for a guess
def calculate_score(F, C, a, b, c, d, e):
    x = math.log(1 + F)
    y = math.log(1 + C)
    return a * x + b * y + c * x * x + d * y * y + e * x * y

# Main game loop
def main():
    # Read the weights from stdin
    weights = list(map(float, input().split()))
    a, b, c, d, e = weights

    # Initialize variables to track the highest score
    highest_score = 0
    valid_guesses = 0

    # Main loop for 3 valid guesses
    while valid_guesses < 3:
        try:
            # Read the guess from stdin
            F, C = map(int, input().split())
            if F < 0 or C < 0 or F + C > 8:
                print("INVALID")
                continue

            # Calculate the score for the guess
            score = calculate_score(F, C, a, b, c, d, e)
            print(f"{score:.3f}")

            # Update the highest score if the current score is higher
            if score > highest_score:
                highest_score = score

            # Increment the count of valid guesses
            valid_guesses += 1
        except EOFError:
            break

    # Print the best score
    print(f"BEST {highest_score:.3f}")

# Run the main function
if __name__ == "__main__":
    main()
