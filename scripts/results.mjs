import {PrismaClient} from "@prisma/client";
import {readFile, stat} from "node:fs/promises";

const db = new PrismaClient();
const [command, argument] = process.argv.slice(2);
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

try {
  if (command === "list") {
    const rows = await db.researchStudy.findMany({
      select: {id: true, importedAt: true}, orderBy: {importedAt: "desc"},
    });
    console.log(JSON.stringify(rows, null, 2));
  } else if (command === "show" && argument) {
    const study = await db.researchStudy.findUnique({where: {id: argument}});
    if (!study) throw Error("Study not found");
    console.log(JSON.stringify(study, null, 2));
  } else if (command === "add" && argument) {
    const info = await stat(argument);
    if (!info.isFile() || info.size > 12*1024*1024) throw Error("Expected a JSON file smaller than 12 MiB");
    const {id, metadata, tables} = JSON.parse(await readFile(argument, "utf8"));
    if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(id) ||
        !isObject(metadata) || !isObject(tables) || !Object.keys(tables).length) {
      throw Error("Expected {id, metadata, tables}");
    }
    for (const [name, rows] of Object.entries(tables)) {
      if (!/^[A-Za-z0-9_-]+$/.test(name) || !Array.isArray(rows) ||
          rows.some(row => !isObject(row) || Object.values(row).some(value =>
            value !== null && typeof value !== "string" && typeof value !== "boolean" &&
            !(typeof value === "number" && Number.isFinite(value))))) {
        throw Error("Invalid table: "+name);
      }
    }
    // Insert only: never replace an existing scientific result.
    await db.researchStudy.create({data: {id, metadata, tables}});
    console.log("Stored "+id);
  } else {
    throw Error("Usage: results.mjs list | show STUDY_ID | add FILE.json");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
