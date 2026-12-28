import { NextRequest, NextResponse } from "next/server";
import { isProfessorRequestAuthenticated } from "@/lib/auth/professorAuth";
import { readSheet, updateRow, isGoogleSheetsConfigured } from "@/lib/google-sheets/server";
import { reconcile } from "@/lib/finance/access";
import { enabled, mode, financeRows } from "@/lib/finance/source";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

async function sync(write: boolean) {
  if ((!enabled && mode !== "preview") || !isGoogleSheetsConfigured())
    return NextResponse.json({state:"disabled"}, {status:503});
  let saved = 0;
  try {
    const [students, finance] = await Promise.all([readSheet("Alunos"), financeRows()]);
    if (!students.length) throw Error("empty");
    const plan = reconcile(students, finance);
    if (write && enabled) {
      const stop = Date.now() + 67000;
      for (const change of plan.changes) {
        if (Date.now() >= stop) break;
        // Refresh both sides before persisting. Never write a payment or an entire row.
        const [current, latest] = await Promise.all([readSheet("Alunos"), financeRows()]);
        const confirmed = reconcile(current, latest).changes.find(c =>
          c.id === change.id && c.key === change.key && c.from === change.from && c.to === change.to);
        if (!confirmed) continue;
        const row = current.find(s => String(s.id) === confirmed.id);
        const field = row && "statusCadastro" in row ? "statusCadastro" : "status";
        await updateRow("Alunos", confirmed.id, {[field]:confirmed.to});
        saved++;
      }
    }
    return NextResponse.json({mode, total:students.length, review:plan.review,
      activate:plan.changes.filter(c=>c.to==="ativo").length,
      deactivate:plan.changes.filter(c=>c.to==="inativo").length,saved});
  } catch {
    console.error("Falha ao sincronizar acesso financeiro", {saved});
    return NextResponse.json({state:"unavailable",saved},{status:503});
  }
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") === "Bearer " + secret) return sync(true);
  if (!isProfessorRequestAuthenticated(request)) return NextResponse.json({error:"Acesso restrito"},{status:401});
  return sync(false);
}
