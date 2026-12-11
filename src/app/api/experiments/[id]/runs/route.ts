import {NextResponse} from "next/server";
import {db} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, {params}: {params: Promise<{id: string}>}) {
  const {id} = await params;
  const runs = await db.experimentRun.findMany({
    where: {experimentId: id},
    orderBy: {importedAt: "desc"},
    include: {files: {select: {path: true}}},
  });
  return NextResponse.json({runs}, {headers: {"Cache-Control": "private, no-store"}});
}
