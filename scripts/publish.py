#!/usr/bin/env python3
"""Publish consolidated Hefest CSVs or generic JSONL observation records."""
import argparse
import csv
import json
import os
import re
import shlex
import math
from pathlib import Path
from urllib.request import Request, urlopen

def historical(directory):
    def records(name):
        with (directory / (name + ".csv")).open(newline="") as f:
            yield from csv.DictReader(f)
    for name in ("metrics", "propagation", "slices", "timings"):
        for row in records(name):
            run = "hefest-" + row["job"]
            dims = {"sample": row["sample"], "variant": "full", "codec": "kakadu",
                    "transform": "mct", "compression_domain": "projection",
                    "reference": "alba_advanced_gridrec_full_v1",
                    "algorithm": "gridrec", "cor_mode": "alba", "normalization": "advanced"}
            for k in ("requested_ratio", "bps", "actual_ratio"):
                if row.get(k): dims[k] = float(row[k])
            def emit(metric, value, extra=None):
                return {"run_id": run, "metadata": {"source": "hefest", "protocol": "full_compression"},
                        "metric": metric, "value": float(value), "dimensions": {**dims, **(extra or {})}}
            if name == "metrics":
                stage = {"stage": row["stage"].lower()}
                yield emit("mse", row["mse"], stage)
                yield emit("range_normalized_mse", row["normalized_mse"], stage)
                if row["stage"].lower() == "projection":
                    yield emit("bps", row["bps"])
                    yield emit("actual_ratio", row["actual_ratio"])
            elif name == "propagation":
                yield emit("nmse_ratio", row["nmse_ratio"], {"input_stage": row["input_stage"].lower(), "output_stage": row["output_stage"].lower()})
            elif name == "slices":
                yield emit("slice_mse", row["mse"], {"stage": "reconstruction", "slice": int(row["slice"])})
            else:
                yield emit("execution_time", row["seconds"], {"phase": row["phase"]})

def projection_rd(directory):
    """Import completed full-resolution Hefest projection sweeps."""
    for folder in sorted(directory.glob("S02-projection-rd-*")):
        match = re.fullmatch(r"S02-projection-rd-(sample_[0-9]{4,})-full-([0-9]+)\.[A-Za-z0-9]+", folder.name)
        if not match:
            continue
        if not (folder / "exit-code.txt").is_file() or (folder / "exit-code.txt").read_text().strip() != "0":
            continue
        sample, job = match.groups()
        command = shlex.split((folder / "command.txt").read_text())
        pattern = command[command.index("--pattern") + 1]
        kind = re.fullmatch(r"PCO_EDGE_(tomography|flatfield|darkfield)_data_\*\.tiff", pattern)
        if not kind:
            raise ValueError(f"Unknown frame pattern in {folder}")
        commit = (folder / "scientific-commit.txt").read_text().strip()
        container = (folder / "container.sha256").read_text().split()[0]
        metadata = {"source": "hefest", "protocol": "projection_rd", "study": "S02",
                    "scientific_commit": commit, "container_sha256": container,
                    "directory": folder.name, "command": command}
        with (folder / "output" / "rd.csv").open(newline="") as f:
            rows = list(csv.DictReader(f))
        expected = {(codec, float(rate)) for codec in command[command.index("--codecs")+1:command.index("--rates")]
                    for rate in command[command.index("--rates")+1:next((i for i in range(command.index("--rates")+1, len(command)) if command[i].startswith("--")), len(command))]}
        actual = {(row["codec"], float(row["setting"])) for row in rows}
        if actual != expected or len(rows) != len(expected):
            raise ValueError(f"Incomplete or duplicated RD sweep in {folder}")
        for row in rows:
            rate = float(row["setting"])
            bps = float(row["bps"])
            if not math.isfinite(bps) or bps <= 0 or rate <= 0:
                raise ValueError(f"Invalid bitrate in {folder}")
            dims = {"sample": sample, "variant": "full", "stage": "projection",
                    "image_kind": kind.group(1), "reference": "original_selected_frames",
                    "protocol": "projection_rd", "codec": row["codec"],
                    "requested_bps": rate, "requested_ratio": 16 / rate,
                    "bps": bps, "actual_ratio": 16 / bps,
                    "frames": int(row["frames"]), "group_size": int(row["group_size"]),
                    "bitrate_basis": row["bitrate_basis"],
                    "reversible": row["reversible"].lower() == "true"}
            for key in ("spectral_levels", "mct_offset"):
                if row.get(key):
                    dims[key] = int(row[key])
            for metric, value in (("mse", row["mse"]), ("range_normalized_mse", row["nmse"]),
                                  ("psnr_db", row["psnr_db"]), ("bps", bps),
                                  ("actual_ratio", 16 / bps)):
                yield {"run_id": "hefest-rd-" + job, "metadata": metadata,
                       "metric": metric, "value": float(value), "dimensions": dims}


def publish(records, url, token):
    batches = {}
    def flush(run):
        metadata, rows = batches.pop(run)
        body = json.dumps({"run_id": run, "metadata": metadata, "observations": rows}, allow_nan=False).encode()
        request = Request(url, data=body, headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
        with urlopen(request, timeout=60) as response:
            print(run, response.read().decode())
    for record in records:
        row = dict(record)
        run, metadata = row.pop("run_id"), row.pop("metadata")
        current, rows = batches.setdefault(run, (metadata, []))
        if metadata != current: raise ValueError("Inconsistent metadata for " + run)
        rows.append(row)
        if len(rows) >= 500: flush(run)
    for run in list(batches): flush(run)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--historical", action="store_true", help="Read the four consolidated Hefest CSVs")
    modes.add_argument("--projection-rd", action="store_true", help="Read completed Hefest S02 run directories")
    args = parser.parse_args()
    if args.historical:
        publish(historical(args.path), os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
    elif args.projection_rd:
        records = list(projection_rd(args.path))
        if not records:
            parser.error("No completed S02 projection RD runs found")
        publish(records, os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
    else:
        with args.path.open() as f:
            publish((json.loads(line) for line in f if line.strip()), os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
if __name__ == "__main__":
    main()
