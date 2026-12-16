import argparse
from app import run


def main():
    parser = argparse.ArgumentParser()
    run(parser.parse_args())


if __name__ == "__main__":
    main()
