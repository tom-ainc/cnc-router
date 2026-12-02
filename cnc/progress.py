"""Router progress sinks for plain Python and Golf's captured script runner."""
from pathlib import Path
import os
import sys
import threading


def _open_terminal():
    try:
        return open('/dev/tty', 'w', buffering=1)
    except OSError:
        pass
    # Golf's isolated worker may have no controlling terminal. Find a terminal
    # still held by its launcher; never write into a pipe or protocol descriptor.
    pid = os.getpid()
    for _ in range(12):
        try:
            parent = int(next(line.split()[1] for line in Path(f'/proc/{pid}/status').read_text().splitlines()
                              if line.startswith('PPid:')))
            if not parent or parent == pid:
                break
            pid = parent
            for fd in (2, 1):
                try:
                    target = os.readlink(f'/proc/{pid}/fd/{fd}')
                    if target.startswith('/dev/pts/') or target.startswith('/dev/tty'):
                        return open(target, 'w', buffering=1)
                except OSError:
                    continue
        except (OSError, ValueError, StopIteration):
            break
    return None


class ProgressOutput:
    def __init__(self):
        self.stream = sys.stdout
        self.terminal = None
        # Golf captures both stdout and stderr. Its controlling terminal is the
        # caller's terminal, and must be opened separately to stream progress.
        if hasattr(self.stream, 'whole'):
            self.terminal = _open_terminal()
        self.closed = False
        self.lock = threading.Lock()

    def emit(self, line):
        with self.lock:
            print(line, file=self.stream, flush=True)
            capture = getattr(self.stream, 'whole', None)
            if capture is not None:
                capture.flush()
            if self.terminal is not None:
                try:
                    print(line, file=self.terminal, flush=True)
                except OSError:
                    self.terminal.close()
                    self.terminal = None

    def close(self):
        if self.closed:
            return
        self.closed = True
        with self.lock:
            if self.terminal is not None:
                self.terminal.close()
                self.terminal = None
