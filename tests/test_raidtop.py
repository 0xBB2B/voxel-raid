import json
import tempfile
import unittest
from contextlib import redirect_stdout
from datetime import datetime, timezone
from io import StringIO
from pathlib import Path
from unittest.mock import patch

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

    def write_at(self, second, online, avg=None, p99=None):
        stamp = datetime.fromtimestamp(second, timezone.utc).isoformat()
        data = json.loads(sample(stamp, online))
        if avg is not None:
            data.update(avgLatencyMs=avg, p99LatencyMs=p99)
        with (self.folder / raidtop.filename(second)).open("a") as out:
            out.write(json.dumps(data) + "\n")

    def test_all_time_ranges_cutoff_gaps_and_independent_peaks(self):
        end = self.now + 1234
        self.assertEqual(raidtop.WINDOWS, (60, 300, 900, 3600, 10800, 21600, 86400, 259200, 604800, 2592000))
        for seconds in raidtop.WINDOWS:
            self.write_at(end - seconds, 18, 99, 199)
            self.write_at(end - seconds + 1, 1, 90, 100)
            self.write_at(end - seconds + 2, 2, 10, 170)
            self.write_at(end, 0)
            reader = raidtop.LogReader(self.folder)
            reader.poll(end)
            reader.select(seconds, end)
            reader.backfill()
            avg, p99, online, total = reader.series(seconds, end)
            self.assertLessEqual(len(avg), 43201)
            self.assertEqual(max(v for v in avg if v is not None), 90)
            self.assertEqual(max(v for v in p99 if v is not None), 170)
            self.assertEqual(max(v for v in online if v is not None), 2)
            self.assertIsNone(online[len(online) // 2])
            self.assertEqual((avg[-1], p99[-1], online[-1], total[-1]), (None, None, 0, 5))
            for path in self.folder.iterdir():
                path.unlink()

    def test_archive_switch_pause_and_live_value(self):
        end = self.now + 25
        self.write_at(end - 7200, 6, 8, 134)
        self.write_at(end - 2, 5)
        self.write_at(end, 0)
        self.reader.poll(end)
        self.reader.select(30 * raidtop.DAY, end)
        self.reader.backfill(0)
        self.assertTrue(self.reader.pending)
        self.reader.select(60, end)
        self.assertFalse(self.reader.pending)
        self.reader.select(3 * raidtop.HOUR, end)
        self.reader.backfill()
        self.assertIn(134, self.reader.series(10800, end)[1])
        self.reader.select(10800, end + 1)
        self.assertFalse(self.reader.pending)
        self.write_at(end + 1, 3)
        self.reader.poll(end + 1)
        self.assertEqual(self.reader.series(10800, end + 1)[2][-1], 5)
        self.assertEqual(self.reader.records[-1].online, 3)
        buf = StringIO()
        with redirect_stdout(buf):
            raidtop.snapshot(self.reader, end + 1, 4)
        self.assertIn("最近 3 小时", buf.getvalue())
        self.assertIn("P99 延迟峰值  134.00 ms", buf.getvalue())
        self.assertIn("当前连接  3\n", buf.getvalue())

    def test_shortcuts_include_zero_and_cycle(self):
        screen = Screen(24, 80)
        keys = iter([ord(c) for c in " 4235678901"] + [raidtop.curses.KEY_LEFT, raidtop.curses.KEY_RIGHT, ord("q")])
        frames = []
        def keypress():
            frames.append(screen.text)
            return next(keys)
        screen.getch = keypress
        screen.timeout = lambda delay: None
        with patch.object(raidtop, "colors", return_value=[0] * 8), patch.object(raidtop.curses, "curs_set"):
            raidtop.run(screen, self.reader)
        for i, key in enumerate("11423567890101"):
            self.assertIn(raidtop.duration(raidtop.SHORTCUTS.index(key)), frames[i])
        self.assertIn("已暂停", frames[1])
        self.assertIn("30d", frames[0])

    def test_long_range_rollover_and_corrupt_archive(self):
        end = self.now + 3599
        self.write_at(end - 86400, 9)
        self.write_at(end - 86399, 8)
        self.write_at(end - 4000, 7)
        with (self.folder / raidtop.filename(end - 4000)).open("a") as out:
            out.write("broken\n" + sample("2026-12-18T08:59:59Z", 99).rstrip())
        (self.folder / raidtop.filename(end - 12000)).symlink_to(self.hour)
        self.write_at(end, 1)
        self.reader.poll(end)
        self.reader.select(raidtop.DAY, end)
        self.reader.backfill()
        self.assertEqual(max(v or 0 for v in self.reader.series(raidtop.DAY, end)[2]), 8)
        self.write_at(end + 1, 2)
        self.reader.poll(end + 1)
        self.reader.select(raidtop.DAY, end + 1)
        self.reader.backfill()
        self.assertEqual(max(v or 0 for v in self.reader.series(raidtop.DAY, end + 1)[2]), 7)
        for rows, cols in ((9, 36), (21, 54), (18, 62), (24, 80), (38, 136)):
            screen = Screen(rows, cols)
            raidtop.render(screen, [0] * 8, self.reader, end + 1, 6, False)
            self.assertIn("最近 24 小时", screen.text)
            self.assertIn("q 退出", screen.text)
            if cols >= 62:
                self.assertIn("12-17", screen.text)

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
