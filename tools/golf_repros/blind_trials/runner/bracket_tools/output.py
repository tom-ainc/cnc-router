"""Progress and display helpers, separate from geometry construction."""


def progress(message):
    print(message, flush=True)


def display(part, show_part, name="bracket"):
    show_part(part, name)
