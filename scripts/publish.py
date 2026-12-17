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


def full_compression(directory):
    """Import completed unified full-acquisition Hefest S03 runs."""
    stages = {"projection", "normalization", "absorbance", "padding", "reconstruction"}
    for folder in sorted(directory.glob("S03-*")):
        match = re.fullmatch(r"S03-(?:full|propagation)-(sample_[0-9]{4,})-full-([0-9]+)\.[A-Za-z0-9]+", folder.name)
        if not match:
            continue
        if not (folder / "exit-code.txt").is_file() or (folder / "exit-code.txt").read_text().strip() != "0":
            continue
        sample, job = match.groups()
        output = folder / "output"
        command = shlex.split((folder / "command.txt").read_text())
        geometry = json.loads((output / "geometry.json").read_text())
        completed = json.loads((output / "complete.json").read_text())["ratios"]
        ratios = {float(r) for r in completed}
        if not ratios or len(ratios) != len(completed) or any(not math.isfinite(r) or r <= 1 for r in ratios):
            raise ValueError(f"Invalid completed ratios in {folder}")
        if (geometry.get("dataset_id", sample) != sample or
                "--sample-id" in command and command[command.index("--sample-id") + 1] != sample):
            raise ValueError(f"Sample mismatch in {folder}")
        commit = (folder / "scientific-commit.txt").read_text().strip()
        container = (folder / "container.sha256").read_text().split()[0]
        if not re.fullmatch(r"[a-fA-F0-9]{40}", commit) or not re.fullmatch(r"[a-fA-F0-9]{64}", container):
            raise ValueError(f"Invalid provenance in {folder}")
        algorithm = geometry["algorithm"]
        cor_mode = command[command.index("--cor-mode") + 1]
        if "codec_method" in geometry:
            codec = geometry
            normalization = geometry["normalization_mode"]
            if codec["bitrate_basis"] != "jpeg2000_payload" or codec["reversible"] is not False:
                raise ValueError(f"Unexpected coding basis in {folder}")
            legacy = False
        elif commit == "9d994539a785a9590a297b34cf12b2b2879a578f":
            # Verified against pipeline/full_acquisition.py and pipeline/codec.py
            # at this exact revision: one acquisition-wide rate-limited codestream,
            # four interleaved components, reversible spatial/spectral transforms,
            # Mstage_xforms:I25={DWT,1,4,2,0}. Not the later S02 lossy profile.
            codec = {"codec_method": "mct", "codec_profile": "legacy_acquisition_wide_mct_v1",
                     "group_size": 4, "spectral_levels": 2, "reversible": True,
                     "bitrate_basis": "jpeg2000_payload"}
            normalization = command[command.index("--normalization-mode") + 1]
            legacy = True
        else:
            raise ValueError(f"Missing codec profile for unverified scientific revision {commit} in {folder}")
        method = codec["codec_method"]
        if method not in {"mct", "independent"} or algorithm not in {"gridrec", "sirt", "fbp"} or normalization not in {"advanced", "standard"} or cor_mode not in {"alba", "single", "tilted"}:
            raise ValueError(f"Unrecognized codec or reconstruction configuration in {folder}")
        for flag, value in (("--method", method), ("--algorithm", algorithm), ("--normalization-mode", normalization)):
            if flag in command and command[command.index(flag) + 1] != value:
                raise ValueError(f"Command/geometry mismatch for {flag} in {folder}")
        if "--ratios" in command:
            start = command.index("--ratios") + 1
            end = next((i for i in range(start, len(command)) if command[i].startswith("--")), len(command))
            if {float(x) for x in command[start:end]} != ratios:
                raise ValueError(f"Command/completion ratio mismatch in {folder}")
        if len(geometry["shape"]) != 3 or any(not isinstance(n, int) or n <= 0 for n in geometry["shape"]):
            raise ValueError(f"Invalid acquisition shape in {folder}")
        metadata = {"source": "hefest", "protocol": "full_compression", "study": "S03",
                    "scientific_commit": commit, "container_sha256": container,
                    "directory": folder.name, "command": command, "geometry": geometry}
        base = {"sample": sample, "variant": "full", "codec": "kakadu", "transform": method,
                "compression_domain": "projection", "reference": "uncompressed_s03_same_pipeline_v1",
                "algorithm": algorithm, "cor_mode": cor_mode, "normalization": normalization,
                "codec_profile": codec["codec_profile"], "group_size": int(codec["group_size"]),
                "bitrate_basis": codec["bitrate_basis"], "reversible": codec["reversible"]}
        if legacy:
            base["codestream_scope"] = "acquisition"
            metadata["codec_configuration"] = codec
        if codec.get("spectral_levels") is not None:
            base["spectral_levels"] = int(codec["spectral_levels"])
        if geometry.get("num_iter") is not None:
            base["num_iter"] = int(geometry["num_iter"])
        if "--center" in command:
            base["manual_center"] = float(command[command.index("--center") + 1])

        def rows(filename):
            with (output / filename).open(newline="") as stream:
                yield from csv.DictReader(stream)

        def emit(metric, value, dims):
            value = float(value)
            if not math.isfinite(value) or value < 0:
                raise ValueError(f"Invalid {metric} in {folder}")
            return {"run_id": "hefest-s03-" + job, "metadata": metadata,
                    "metric": metric, "value": value, "dimensions": dims}

        conditions = {}
        seen = set()
        metrics = list(rows("metrics.csv"))
        for row in metrics:
            ratio = float(row["requested_ratio"])
            stage = row["stage"].lower()
            bps, actual_ratio = float(row["bps"]), float(row["actual_ratio"])
            if ratio not in ratios or stage not in stages or (ratio, stage) in seen:
                raise ValueError(f"Invalid or duplicate stage at ratio {ratio} in {folder}")
            if row["method"] != method or row.get("algorithm", algorithm) != algorithm:
                raise ValueError(f"Metric/geometry method mismatch in {folder}")
            if not math.isfinite(bps) or not math.isfinite(actual_ratio) or bps <= 0 or actual_ratio <= 0 or not math.isclose(bps * actual_ratio, 16, rel_tol=1e-6):
                raise ValueError(f"Invalid achieved bitrate in {folder}")
            dims = {**base, "requested_ratio": ratio, "bps": bps, "actual_ratio": actual_ratio}
            if conditions.setdefault(ratio, dims) != dims:
                raise ValueError(f"Inconsistent achieved bitrate across stages in {folder}")
            seen.add((ratio, stage))
        if seen != {(r, s) for r in ratios for s in stages}:
            raise ValueError(f"Incomplete stage measurements in {folder}")
        for row in metrics:
            ratio = float(row["requested_ratio"])
            dims = {**conditions[ratio], "stage": row["stage"].lower()}
            yield emit("mse", row["mse"], dims)
            yield emit("range_normalized_mse", row["normalized_mse"], dims)
            if dims["stage"] == "projection":
                yield emit("bps", dims["bps"], conditions[ratio])
                yield emit("actual_ratio", dims["actual_ratio"], conditions[ratio])

        order = ["projection", "normalization", "absorbance", "padding", "reconstruction"]
        expected_transitions = {(r, a, b) for r in ratios for a, b in zip(order, order[1:])}
        transitions = set()
        for row in rows("propagation.csv"):
            ratio = float(row["requested_ratio"])
            before, after = row["input_stage"].lower(), row["output_stage"].lower()
            key = (ratio, before, after)
            if key not in expected_transitions or key in transitions or not math.isclose(float(row["bps"]), conditions[ratio]["bps"], rel_tol=1e-6):
                raise ValueError(f"Invalid propagation transition in {folder}")
            transitions.add(key)
            if row["nmse_ratio"] not in ("", None):
                yield emit("nmse_ratio", row["nmse_ratio"], {**conditions[ratio], "input_stage": before, "output_stage": after})
        if transitions != expected_transitions:
            raise ValueError(f"Incomplete propagation transitions in {folder}")

        for ratio in sorted(ratios):
            seen_slices = set()
            for row in rows(f"slices_ratio_{ratio:g}.csv"):
                index = int(row["slice"])
                if index in seen_slices or not math.isclose(float(row["bps"]), conditions[ratio]["bps"], rel_tol=1e-6):
                    raise ValueError(f"Invalid slice measurement in {folder}")
                seen_slices.add(index)
                yield emit("slice_mse", row["mse"], {**conditions[ratio], "stage": "reconstruction", "slice": index})
            if seen_slices != set(range(geometry["shape"][1])):
                raise ValueError(f"Incomplete slices at ratio {ratio:g} in {folder}")
        phases = set()
        for row in rows("timings.csv"):
            ratio, phase = float(row["requested_ratio"]), row["phase"]
            if ratio not in ratios or not phase or (ratio, phase) in phases:
                raise ValueError(f"Invalid timing in {folder}")
            phases.add((ratio, phase))
            yield emit("execution_time", row["seconds"], {**conditions[ratio], "phase": phase})
        if {r for r, _ in phases} != ratios:
            raise ValueError(f"Incomplete timings in {folder}")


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
    parser.add_argument("--dry-run", action="store_true", help="Validate and count full-compression records without publishing")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--historical", action="store_true", help="Read the four consolidated Hefest CSVs")
    modes.add_argument("--projection-rd", action="store_true", help="Read completed Hefest S02 run directories")
    modes.add_argument("--full-compression", action="store_true", help="Read completed unified Hefest S03 run directories")
    args = parser.parse_args()
    if args.dry_run and not args.full_compression:
        parser.error("--dry-run requires --full-compression")
    if args.historical:
        publish(historical(args.path), os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
    elif args.projection_rd:
        records = list(projection_rd(args.path))
        if not records:
            parser.error("No completed S02 projection RD runs found")
        publish(records, os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
    elif args.full_compression:
        records = list(full_compression(args.path))
        if not records:
            parser.error("No completed unified S03 full-compression runs found")
        counts = {}
        for record in records:
            run_id = record["run_id"]
            counts[run_id] = counts.get(run_id, 0) + 1
        for run_id, count in counts.items():
            print(f"{run_id}: {count} observations validated")
        if not args.dry_run:
            publish(records, os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
    else:
        with args.path.open() as f:
            publish((json.loads(line) for line in f if line.strip()), os.environ["RESULTS_URL"], os.environ["RESULTS_WRITE_TOKEN"])
if __name__ == "__main__":
    main()
