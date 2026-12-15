import argparse
from app import greet


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    print(greet(parser.parse_args().name))


if __name__ == "__main__":
    main()
