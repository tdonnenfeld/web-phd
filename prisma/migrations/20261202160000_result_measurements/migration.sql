CREATE TABLE "RunMeasurement" (
 "runId" TEXT NOT NULL, "sourcePath" TEXT NOT NULL, "sample" TEXT NOT NULL, "ordinal" INTEGER NOT NULL,
 "stage" TEXT NOT NULL, "ratio" DOUBLE PRECISION, "bps" DOUBLE PRECISION NOT NULL,
 "mse" DOUBLE PRECISION NOT NULL, "normalized_mse" DOUBLE PRECISION,
 CONSTRAINT "RunMeasurement_pkey" PRIMARY KEY ("runId","sourcePath","sample","ordinal"),
 CONSTRAINT "RunMeasurement_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ExperimentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "RunMeasurement_stage_bps_idx" ON "RunMeasurement"("stage","bps");
