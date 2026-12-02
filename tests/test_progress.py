import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from cnc.progress import ProgressOutput


class Capture(io.StringIO):
    def __init__(self, whole):
        super().__init__()
        self.whole = whole

    def write(self, text):
        self.whole.write(text)
        return super().write(text)


class ProgressTests(unittest.TestCase):
    def test_captured_output_is_flushed_and_mirrored_to_terminal(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'output.txt'
            with path.open('w') as file:
                capture, terminal = Capture(file), io.StringIO()
                with patch('sys.stdout', capture), patch('builtins.open', return_value=terminal):
                    progress = ProgressOutput()
                progress.emit('stage started')
                self.assertEqual(path.read_text(), 'stage started\n')
                self.assertEqual(capture.getvalue(), 'stage started\n')
                self.assertEqual(terminal.getvalue(), 'stage started\n')
                progress.close()

    def test_plain_python_does_not_duplicate_output(self):
        with tempfile.TemporaryDirectory() as directory, patch('sys.stdout', new_callable=io.StringIO) as output:
            progress = ProgressOutput()
            progress.emit('stage started')
            progress.close()
            self.assertEqual(output.getvalue(), 'stage started\n')



if __name__ == '__main__':
    unittest.main()
