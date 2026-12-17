import csv
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("publish", Path(__file__).resolve().parents[1] / "scripts" / "publish.py")
publish = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publish)


class FullCompressionImportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.run = self.root / "S03-full-sample_0001-full-974.example"
        self.output = self.run / "output"
        self.output.mkdir(parents=True)
        for name, value in {
            "exit-code.txt": "0\n",
            "command.txt": "python -m pipeline --sample-id sample_0001 --ratios 2 --cor-mode alba --method mct --algorithm gridrec --normalization-mode advanced",
            "scientific-commit.txt": "a" * 40,
            "container.sha256": "b" * 64 + "  container.sif",
        }.items():
            (self.run / name).write_text(value)
        geometry = {"shape": [4, 2, 8], "codec_profile": "s02_lossy_v1", "codec_method": "mct",
                    "group_size": 4, "spectral_levels": 5, "algorithm": "gridrec",
                    "normalization_mode": "advanced", "bitrate_basis": "jpeg2000_payload", "reversible": False}
        (self.output / "geometry.json").write_text(json.dumps(geometry))
        (self.output / "complete.json").write_text(json.dumps({"ratios": [2]}))
        stages = ["Projection", "Normalization", "Absorbance", "Padding", "Reconstruction"]
        self.write_rows("metrics.csv", [
            {"requested_ratio": 2, "actual_ratio": 2, "bps": 8, "stage": stage,
             "mse": 1.0, "normalized_mse": 0.1, "method": "mct", "algorithm": "gridrec"}
            for stage in stages
        ])
        self.write_rows("propagation.csv", [
            {"requested_ratio": 2, "bps": 8, "input_stage": a, "output_stage": b, "nmse_ratio": 1}
            for a, b in zip(stages, stages[1:])
        ])
        self.write_rows("slices_ratio_2.csv", [{"slice": i, "bps": 8, "mse": 1.0} for i in range(2)])
        self.write_rows("timings.csv", [{"requested_ratio": 2, "phase": "total", "seconds": 1.0}])

    def write_rows(self, name, rows):
        with (self.output / name).open("w", newline="") as stream:
            writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
            writer.writeheader()
            writer.writerows(rows)

    def test_import(self):
        records = list(publish.full_compression(self.root))
        self.assertEqual(len(records), 19)
        self.assertEqual({row["run_id"] for row in records}, {"hefest-s03-974"})
        self.assertEqual({row["metadata"]["scientific_commit"] for row in records}, {"a" * 40})
        self.assertEqual({row["dimensions"]["codec_profile"] for row in records}, {"s02_lossy_v1"})
        self.assertEqual(len([row for row in records if row["metric"] == "slice_mse"]), 2)
        self.assertEqual(len({(r["metric"], json.dumps(r["dimensions"], sort_keys=True)) for r in records}), len(records))

    def set_legacy_geometry(self):
        path = self.output / "geometry.json"
        geometry = json.loads(path.read_text())
        for field in ("codec_profile", "codec_method", "group_size", "spectral_levels", "normalization_mode", "bitrate_basis", "reversible"):
            del geometry[field]
        geometry.update({"method": "alba_calibrated", "dataset_id": "sample_0001"})
        path.write_text(json.dumps(geometry))

    def test_verified_legacy_profile(self):
        self.set_legacy_geometry()
        (self.run / "scientific-commit.txt").write_text("9d994539a785a9590a297b34cf12b2b2879a578f")
        records = list(publish.full_compression(self.root))
        self.assertEqual(len(records), 19)
        for record in records:
            dims = record["dimensions"]
            self.assertEqual(dims["transform"], "mct")
            self.assertEqual(dims["codec_profile"], "legacy_acquisition_wide_mct_v1")
            self.assertEqual(dims["spectral_levels"], 2)
            self.assertTrue(dims["reversible"])
            self.assertEqual(dims["codestream_scope"], "acquisition")
            self.assertEqual(dims["normalization"], "advanced")

    def test_unverified_legacy_profile_rejected(self):
        self.set_legacy_geometry()
        with self.assertRaisesRegex(ValueError, "unverified scientific revision"):
            list(publish.full_compression(self.root))

    def test_incomplete_slices(self):
        self.write_rows("slices_ratio_2.csv", [{"slice": 0, "bps": 8, "mse": 1.0}])
        with self.assertRaisesRegex(ValueError, "Incomplete slices"):
            list(publish.full_compression(self.root))

    def test_incomplete_run_ignored(self):
        (self.run / "exit-code.txt").write_text("1")
        self.assertEqual(list(publish.full_compression(self.root)), [])


if __name__ == "__main__":
    unittest.main()
