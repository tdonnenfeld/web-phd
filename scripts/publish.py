#!/usr/bin/env python3
"""Publish consolidated Hefest CSVs or generic JSONL observation records."""
import argparse
import csv
import json
import os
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
    parser.add_argument("--historical", action="store_true", help="Read the four consolidated Hefest CSVs")
    args = parser.parse_args()
    if args.historical:
        publish(historical(args.path), os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
    else:
        with args.path.open() as f:
            publish((json.loads(line) for line in f if line.strip()), os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
if __name__ == "__main__":
    main()
