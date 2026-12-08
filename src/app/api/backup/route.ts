import { NextResponse } from "next/server";
import { toLocalDateString } from "@/lib/dates";
import { getAuth } from "@/server/auth/session";
import { exportStoreData } from "@/server/services/backup";
import { logActivity } from "@/server/services/context";

/** Downloads a full JSON backup of the signed-in user's store. */
export async function GET() {
  const auth = await getAuth();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await exportStoreData(auth.ctx);
  await logActivity(auth.ctx, { action: "settings.backup_downloaded", entityType: "settings", entityLabel: "Backup JSON" });
  const stamp = toLocalDateString(new Date(), auth.settings.timezoneOffsetMin);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="myzflow-backup-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
