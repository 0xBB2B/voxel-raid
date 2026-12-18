import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path

from scripts import raidtop


def sample(stamp, online=2):
    return json.dumps({
        "timestamp": stamp, "connections": online, "connectionsSinceStart": 5,
        "samples": online, "avgLatencyMs": 12.5 if online else None,
        "p99LatencyMs": 20 if online else None,
    }) + "\n"


class LogTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name)
        self.reader = raidtop.LogReader(self.folder)
        self.hour = self.folder / "metrics-2026-12-18T09.jsonl"
        self.now = datetime(2026, 12, 18, 9, tzinfo=timezone.utc).timestamp()

    def test_hour_change_and_partial_line(self):
        previous = self.folder / "metrics-2026-12-18T08.jsonl"
        previous.write_text(sample("2026-12-18T08:59:59.100Z"))
        self.reader.poll(self.now - 1)
        line = sample("2026-12-18T09:00:00.100Z", 0)
        self.hour.write_text("{broken}\n" + line[:10])
        self.reader.poll(self.now)
        self.assertEqual(len(self.reader.records), 1)
        with self.hour.open("a") as out:
            out.write(line[10:])
        self.reader.poll(self.now + 1)
        self.reader.poll(self.now + 1)
        self.assertEqual(len(self.reader.records), 2)
        self.assertEqual(self.reader.records[-1].online, 0)
        self.assertIsNone(self.reader.records[-1].avg)
        restarted = raidtop.LogReader(self.folder)
        restarted.poll(self.now + 1)
        self.assertEqual(restarted.records, self.reader.records)

    def test_wait_stale_and_recovery(self):
        self.reader.poll(self.now)
        self.assertEqual(raidtop.status(self.reader, self.now), "等待日志")
        self.hour.write_text(sample("2026-12-18T09:00:00.100Z"))
        self.reader.poll(self.now + 1)
        self.assertEqual(raidtop.status(self.reader, self.now + 1), "实时")
        self.assertIn("停更", raidtop.status(self.reader, self.now + 8))
        self.hour.rename(self.folder / "archived")
        self.hour.write_text(sample("2026-12-18T09:00:08.100Z", 1))
        self.reader.poll(self.now + 9)
        self.assertEqual(self.reader.records[-1].online, 1)
        self.assertEqual(raidtop.status(self.reader, self.now + 9), "实时")

    def test_gaps_and_peak_preservation(self):
        self.hour.write_text(sample("2026-12-18T09:00:00.100Z") + sample("2026-12-18T09:00:02.101Z", 0))
        self.reader.poll(self.now + 3)
        avg, p99, online, total = raidtop.history(self.reader.records, 3, self.now + 2.1)
        self.assertEqual(avg, [12.5, None, None])
        self.assertEqual(p99, [20, None, None])
        self.assertEqual(online, [2, None, 0])
        self.assertEqual(total, [5, None, 5])
        self.assertEqual(list(raidtop.peaks([1, 85, 4, None, None, None], 2)), [85, None])
        self.assertEqual(raidtop.graph([None] * 4, 2, 2, 0, 1), ["  ", "  "])
        self.assertEqual(raidtop.graph([0, 0], 1, 1, 0, 1), ["⣀"])

    def test_invalid_data(self):
        for raw in ["", "{}", "null", sample("bad time"), sample("2026-12-18T09:00:00Z", -1),
                    sample("2026-12-18T09:00:00Z").replace("12.5", "NaN")]:
            self.assertIsNone(raidtop.parse(raw))

    def test_layout(self):
        self.hour.write_text(sample("2026-12-18T09:00:00.100Z"))
        self.reader.poll(self.now + 1)
        for rows, cols in ((7, 31), (9, 36), (20, 54), (40, 56), (18, 62), (24, 80), (38, 136)):
            with self.subTest(rows=rows, cols=cols):
                screen = Screen(rows, cols)
                raidtop.render(screen, [0] * 8, self.reader, self.now + 1, 0, False)
                if cols >= 36:
                    for name in raidtop.LABELS:
                        self.assertIn(name, screen.text)
                    self.assertIn("12.50 ms", screen.text)
                    self.assertIn("q 退出", screen.text)


class Screen:
    def __init__(self, rows, cols):
        self.dimensions = rows, cols

    def getmaxyx(self):
        return self.dimensions

    def erase(self):
        self.text = []

    def addstr(self, y, x, text, _style):
        rows, cols = self.dimensions
        if y >= rows or x + raidtop.cells(text) > cols:
            raise AssertionError("图表越界")
        self.text.append(text.strip())

    def refresh(self):
        self.text = " ".join(self.text)
