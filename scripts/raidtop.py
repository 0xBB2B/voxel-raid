#!/usr/bin/env python3
"""Voxel Raid 联机监控。只读取服务器生成的每秒汇总日志。"""

import argparse
import curses
import json
import math
import os
import sys
import time
import unicodedata
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import NamedTuple, Optional


HOUR = 3600
DAY = 24 * HOUR
WINDOWS = (60, 300, 900, HOUR, 3 * HOUR, 6 * HOUR, DAY, 3 * DAY, 7 * DAY, 30 * DAY)
RANGES = ("1m", "5m", "15m", "1h", "3h", "6h", "24h", "3d", "7d", "30d")
SHORTCUTS = "1234567890"
LABELS = ("平均延迟", "P99 延迟", "当前连接", "累计连接")
AVG, P99, ONLINE, TOTAL, TEXT, MUTED, GRID, ALERT = range(8)


class Record(NamedTuple):
    timestamp: float
    avg: Optional[float]
    p99: Optional[float]
    online: int
    total: int
    samples: int


def parse(line):
    try:
        data = json.loads(line)
        stamp = datetime.fromisoformat(data["timestamp"].replace("Z", "+00:00"))
        counts = data["connections"], data["connectionsSinceStart"], data["samples"]
        if any(type(n) is not int or not 0 <= n <= 2**53 for n in counts):
            return None
        delays = (data["avgLatencyMs"], data["p99LatencyMs"]) if counts[2] else (None, None)
        if counts[2] and any(type(n) not in (float, int) or not 0 <= n <= 86400000 for n in delays):
            return None
        return Record(stamp.timestamp(), *delays, *counts)
    except (AttributeError, KeyError, ValueError, TypeError, OverflowError):
        return None


def hour_start(stamp):
    return int(stamp) // HOUR * HOUR


def filename(stamp):
    return time.strftime("metrics-%Y-%m-%dT%H.jsonl", time.gmtime(stamp))


def minutes(records):
    # 四个指标分别保留每分钟的峰值。没有回包的秒数不参与延迟统计。
    result = {}
    for record in records:
        minute = int(record.timestamp) // 60
        values = result.get(minute)
        if values is None:
            result[minute] = list(record[1:5])
            continue
        for i in range(4):
            n = record[i + 1]
            if n is not None and (values[i] is None or n > values[i]):
                values[i] = n
    return result


class LogReader:
    def __init__(self, folder):
        self.folder = folder
        self.records = deque(maxlen=2 * HOUR)
        self.cursor = None
        self.offset = 0
        self.error = ""
        self.archives = {}
        self.bounds = None
        self.edge = []
        self.pending = deque()
        self.requested = 0
        self.history_error = False

    def read(self, path):
        if path.is_symlink():
            return
        with path.open("rb") as stream:
            info = os.fstat(stream.fileno())
            key = path, info.st_dev, info.st_ino
            if self.cursor != key or info.st_size < self.offset:
                self.cursor = key
                self.offset = 0
            # 按小时轮转，保留两份小时文件即可跨整点显示最近一小时。
            stream.seek(self.offset)
            for line in stream:
                if not line.endswith(b"\n"):
                    break
                self.offset = stream.tell()
                record = parse(line)
                if record and (not self.records or record.timestamp > self.records[-1].timestamp):
                    self.records.append(record)

    def poll(self, now):
        self.error = ""
        try:
            if self.cursor is None:
                for path in sorted(self.folder.glob("metrics-????-??-??T??.jsonl"))[-2:]:
                    self.read(path)
            hour = filename(now)
            if self.cursor and self.cursor[0].name != hour:
                previous = self.folder / filename(now - HOUR)
                if previous.exists():
                    self.read(previous)
            self.read(self.folder / hour)
        except FileNotFoundError:
            if not self.folder.is_dir():
                self.error = "未找到日志目录"
        except OSError:
            self.error = "无法读取日志"

    def select(self, seconds, end):
        bounds = (hour_start(end - seconds + 1), hour_start(end)) if seconds > HOUR else None
        if bounds == self.bounds:
            return
        self.bounds = bounds
        self.pending.clear()
        self.edge = []
        self.history_error = False
        if not bounds:
            return
        first, current = bounds
        cutoff = current - max(WINDOWS)
        self.archives = {h: data for h, data in self.archives.items() if h >= cutoff}
        # 最近的文件优先。窗口起点所在的小时单独保留秒记录，以便精确排除窗口外的峰值。
        for hour in range(current - HOUR, first - 1, -HOUR):
            if hour == first or hour not in self.archives:
                self.pending.append(hour)
        self.requested = len(self.pending)

    def backfill(self, budget=None):
        deadline = time.monotonic() + budget if budget is not None else None
        while self.pending:
            hour = self.pending.popleft()
            path = self.folder / filename(hour)
            records = []
            try:
                if not path.is_symlink():
                    with path.open("rb") as stream:
                        for line in stream:
                            if line.endswith(b"\n"):
                                record = parse(line)
                                if record and hour_start(record.timestamp) == hour:
                                    records.append(record)
            except FileNotFoundError:
                pass
            except OSError:
                self.history_error = True
                continue
            self.archives[hour] = minutes(records)
            if hour == self.bounds[0]:
                self.edge = records
            if deadline is not None and time.monotonic() >= deadline:
                break

    def series(self, seconds, end):
        if seconds <= HOUR:
            return history(self.records, seconds, end)
        start = int(end) - seconds + 1
        first, current = hour_start(start), hour_start(end)
        offset = start // 60
        rows = [(None,) * 4] * (int(end) // 60 - offset + 1)
        for hour in range(first + HOUR, current, HOUR):
            for minute, values in self.archives.get(hour, {}).items():
                rows[minute - offset] = values
        for records in (self.edge, self.records):
            for minute, values in minutes(r for r in records if start <= r.timestamp <= end).items():
                rows[minute - offset] = values
        return list(zip(*rows))


def history(records, seconds, end):
    rows = [None] * seconds
    for record in reversed(records):
        age = round(end - record.timestamp)
        if age >= seconds:
            break
        if age >= 0 and rows[-1 - age] is None:
            rows[-1 - age] = record
    return [[row[i] if row else None for row in rows] for i in range(1, 5)]


def peaks(values, width):
    # 多秒挤在同一列时保留峰值，整列没有采样时保留空白。
    for x in range(width):
        start = x * len(values) // width
        stop = max(start + 1, (x + 1) * len(values) // width)
        yield max((n for n in values[start:stop] if n is not None), default=None)


def ceiling(value):
    base = 10 ** math.floor(math.log10(max(value, 1)))
    return next(n * base for n in (1, 2, 3, 4, 5, 6, 8, 10) if n * base >= value)


def graph(values, width, height, low, high):
    # 每个盲文字符有两列四行点，按相邻采样连接折线，缺样时断开。
    dots = ((1, 2, 4, 64), (8, 16, 32, 128))
    rows = [bytearray(width) for _ in range(height)]
    last = None
    for x, value in enumerate(peaks(values, 2 * width)):
        if value is None:
            last = None
            continue
        y = round((high - value) * (height * 4 - 1) / (high - low))
        if last is None:
            last = y
        for pixel in range(min(last, y), max(last, y) + 1):
            rows[pixel // 4][x // 2] |= dots[x % 2][pixel % 4]
        last = y
    return ["".join(chr(0x2800 + dot) if dot else " " for dot in row) for row in rows]


def value_text(value, metric):
    if value is None:
        return "—"
    return f"{value:,.2f} ms" if metric < ONLINE else f"{value:,}"


def clock(stamp, dated=False):
    return time.strftime("%m-%d %H:%M" if dated else "%H:%M:%S", time.gmtime(stamp))


def duration(span):
    name = RANGES[span]
    unit = {"m": "分钟", "h": "小时", "d": "天"}[name[-1]]
    return f"最近 {name[:-1]} {unit}"


def status(reader, now):
    if reader.error:
        return reader.error
    if not reader.records:
        return "等待日志"
    age = now - reader.records[-1].timestamp
    if age >= 4:
        return f"日志停更 {int(age)}s"
    return "实时"


def snapshot(reader, now, span=None):
    state = status(reader, now)
    record = reader.records[-1] if reader.records else None
    stamp = clock(record.timestamp) + " UTC" if record else ""
    print(f"VOXEL RAID  /  raidtop   {state}   {stamp}")
    if record:
        for index, name in enumerate(LABELS):
            print(f"{name}  {value_text(record[index + 1], index)}")
        print(f"有效回包  {record.samples} / 秒")
    if span is not None:
        seconds = WINDOWS[span]
        end = record.timestamp if state == "实时" else now
        reader.select(seconds, end)
        reader.backfill()
        print(f"{duration(span)}  {clock(end - seconds + 1, True)} — {clock(end, True)} UTC")
        for i, values in enumerate(reader.series(seconds, end)):
            peak = max((v for v in values if v is not None), default=None)
            print(f"{LABELS[i]}峰值  {value_text(peak, i)}")
        if reader.history_error:
            print("部分历史日志无法读取")


def cells(text):
    return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in text)


def colors():
    if not curses.has_colors() or "NO_COLOR" in os.environ:
        return [0] * 8
    try:
        curses.use_default_colors()
        background = -1
    except curses.error:
        background = curses.COLOR_BLACK
    palette = (81, 215, 79, 147, 253, 246, 239, 203) if curses.COLORS >= 256 else (6, 3, 2, 5, 7, 7, 6, 1)
    for index, color in enumerate(palette, 1):
        curses.init_pair(index, color, background)
    return [curses.color_pair(i) for i in range(1, 9)]


def card(put, x, y, w, h, metric, values, high, end, seconds, current):
    name = LABELS[metric]
    put(y, x, "╭" + "─" * (w - 2) + "╮", metric)
    put(y, x + 2, f" {name} ", metric, True)
    put(y + h - 1, x, "╰" + "─" * (w - 2) + "╯", metric)
    for row in range(y + 1, y + h - 1):
        put(row, x, "│", metric)
        put(row, x + w - 1, "│", metric)

    valid = [v for v in values if v is not None]
    value = value_text(current, metric)
    put(y + 1, x + 2, value, metric, True)
    if valid:
        summary = "本次启动" if metric == TOTAL else "峰值 " + value_text(max(valid), metric)
        if cells(value + summary) + 6 <= w:
            put(y + 1, x + w - 2 - cells(summary), summary, MUTED)

    low = 0
    if metric == TOTAL and valid:
        low = max(0, min(valid) - 1)
        high = max(valid) + 1
    left = x + 3 + len(str(high))
    width, height = x + w - 2 - left, h - 4
    top = y + 2
    if valid:
        for i in (0, height // 2, height - 1):
            tick = round(high - (high - low) * i / (height - 1))
            if i in (0, height - 1) or low < tick < high:
                put(top + i, left - len(str(tick)) - 1, str(tick), MUTED)
            put(top + i, left, ("·   " * width)[:width], GRID)
        for i, line in enumerate(graph(values, width, height, low, high)):
            for pos, dot in enumerate(line):
                if dot != " ":
                    put(top + i, left + pos, dot, metric, True)
    else:
        msg = "暂无心跳回包" if metric < ONLINE else "等待日志"
        put(top + height // 2, x + (w - cells(msg)) // 2, msg, MUTED)
    start = end - seconds + 1
    dated = int(start) // DAY != int(end) // DAY
    left_time = " " + clock(start, dated) + " "
    right_time = " " + clock(end, dated) + " "
    put(y + h - 1, x + 2, left_time, MUTED)
    put(y + h - 1, x + w - 2 - len(right_time), right_time, MUTED)


def render(win, palette, reader, now, span, paused):
    rows, cols = win.getmaxyx()
    win.erase()

    def put(y, x, text, color=TEXT, bold=False):
        if not (0 <= y < rows and 0 <= x < cols):
            return
        if x + 2 * len(text) >= cols:
            while text and x + cells(text) > cols - (y == rows - 1):
                text = text[:-1]
        if text:
            win.addstr(y, x, text, palette[color] | (curses.A_BOLD if bold else 0))

    if cols < 36 or rows < 9:
        put(0, 0, "raidtop   q 退出", ONLINE, True)
        put(1, 0, "请放大窗口至 36 × 9")
        win.refresh()
        return

    state = status(reader, now)
    latest = reader.records[-1] if reader.records else None
    fresh = state == "实时"
    end = latest.timestamp if fresh else now
    seconds = WINDOWS[span]
    series = reader.series(seconds, end)
    current = latest[1:5] if fresh else (None,) * 4
    title = "▚  VOXEL RAID  /  raidtop" if cols >= 64 else "raidtop"
    put(0, 1, title, ONLINE, True)
    badge = "已暂停" if paused else state
    stamp = clock(end) + (" UTC" if cols >= 55 else "")
    put(0, cols - 1 - cells(stamp), stamp, TEXT)
    put(0, cols - 5 - cells(stamp + badge), "● " + badge, ONLINE if fresh and not paused else ALERT, True)

    count = latest.samples if fresh else "—"
    note = f"有效回包 {count}/s"
    if reader.pending:
        progress = 100 - math.ceil(len(reader.pending) * 100 / reader.requested)
        note = f"读取历史 {progress}%"
    elif reader.history_error:
        note = "部分历史缺失"
    elif cols >= 68 and fresh:
        note += "    每秒更新    " + ("联机监控" if latest.online else "暂无在线连接")
    put(1, 1, note, MUTED)
    period = duration(span)
    put(1, cols - 1 - cells(period), period, AVG, True)

    columns = 2 if cols >= 62 else 1
    blocks = 4 // columns
    max_delay = max((n for group in series[:2] for n in group if n is not None), default=1)
    limits = (ceiling(max_delay), ceiling(max_delay), ceiling(max((n or 0 for n in series[2]), default=0)), 1)
    if rows - 4 >= blocks * 7:
        for i, values in enumerate(series):
            row, col = divmod(i, columns)
            x = cols * col // columns
            y = 2 + (rows - 4) * row // blocks
            w = cols * (col + 1) // columns - x
            h = 2 + (rows - 4) * (row + 1) // blocks - y
            card(put, x, y, w, h, i, values, limits[i], end, seconds, current[i])
    else:
        for i, values in enumerate(series):
            y = 2 + (rows - 3) * i // 4
            put(y, 1, LABELS[i], i, True)
            value = value_text(current[i], i)
            put(y, 11, value, TEXT, True)
            if rows >= 15:
                height = (rows - 3) // 4 - 2
                high = max((n or 0 for n in values), default=0) + 1 if i == TOTAL else limits[i]
                for line, dots in enumerate(graph(values, cols - 2, height, 0, high)):
                    put(y + 1 + line, 1, dots, i)
                continue
            start = max(24, 13 + cells(value))
            high = max((n or 0 for n in values), default=1) or 1
            bars = "".join(" " if n is None else "▁▂▃▄▅▆▇█"[round(7 * n / high)]
                           for n in peaks(values, cols - start - 1))
            put(y, start, bars, i)

    action = "继续" if paused else "暂停"
    keys = "空格 " + action + "  q 退出"
    available = cols - 3 - cells(keys)
    for pattern in ("[{}] {} ", "{}:{} "):
        tabs = [pattern.format(key, name) for key, name in zip(SHORTCUTS, RANGES)]
        if len("".join(tabs)) <= available:
            x = 1
            for i, tab in enumerate(tabs):
                put(rows - 1, x, tab, ONLINE if span == i else MUTED, span == i)
                x += len(tab)
            break
    else:
        put(rows - 1, 1, f"←→ [{SHORTCUTS[span]}] {RANGES[span]}", ONLINE, True)
    put(rows - 1, cols - 1 - cells(keys), keys, TEXT)
    win.refresh()


def run(win, reader, span=0):
    try:
        curses.curs_set(0)
    except curses.error:
        pass
    palette = colors()
    paused = False
    next_poll = 0
    now = time.time()
    while True:
        if not paused and time.monotonic() >= next_poll:
            now = time.time()
            reader.poll(now)
            next_poll = time.monotonic() + 1
        end = reader.records[-1].timestamp if status(reader, now) == "实时" else now
        reader.select(WINDOWS[span], end)
        reader.backfill(.08)
        render(win, palette, reader, now, span, paused)
        timeout = -1 if paused else max(1, round(1000 * (next_poll - time.monotonic())))
        win.timeout(10 if reader.pending else timeout)
        key = win.getch()
        if key in (ord("q"), ord("Q"), 27):
            return
        if key in (ord(" "), ord("p")):
            paused = not paused
            next_poll = 0
        elif ord("0") <= key <= ord("9"):
            span = SHORTCUTS.index(chr(key))
        elif key in (curses.KEY_LEFT, curses.KEY_RIGHT):
            span = (span + (1 if key == curses.KEY_RIGHT else -1)) % len(WINDOWS)


def main():
    base = Path(__file__).resolve().parent
    if base.name == "scripts":
        base = base.parent
    parser = argparse.ArgumentParser(prog="raidtop", description="Voxel Raid 终端联机监控")
    parser.add_argument("--log-dir", type=Path, default=os.environ.get("LOG_DIR", base / "log"), help="监控日志目录")
    parser.add_argument("--once", action="store_true", help="打印当前指标后退出")
    parser.add_argument("--window", choices=RANGES, help="打开指定时间范围，配合 --once 显示区间峰值")
    args = parser.parse_args()
    span = RANGES.index(args.window) if args.window else None
    reader = LogReader(args.log_dir)
    if args.once or not sys.stdin.isatty() or not sys.stdout.isatty():
        now = time.time()
        reader.poll(now)
        snapshot(reader, now, span)
        return
    try:
        try:
            curses.setupterm()
        except curses.error:
            os.environ["TERM"] = "xterm-256color"
        curses.wrapper(run, reader, span or 0)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
