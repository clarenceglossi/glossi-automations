import { NextResponse } from "next/server";
import { getSequences, getEmailMetrics, getDomainMetrics } from "@/lib/apollo";
import { getPipelineCounts } from "@/lib/attio";

export const revalidate = 300; // 5 min cache

export async function GET() {
  try {
    const [sequences, emailMetrics, domainMetrics, pipelineCounts] = await Promise.allSettled([
      getSequences(),
      getEmailMetrics(),
      getDomainMetrics(),
      getPipelineCounts(),
    ]);

    return NextResponse.json({
      sequences: sequences.status === "fulfilled" ? sequences.value : [],
      emailMetrics: emailMetrics.status === "fulfilled" ? emailMetrics.value : null,
      domainMetrics: domainMetrics.status === "fulfilled" ? domainMetrics.value : null,
      pipelineCounts: pipelineCounts.status === "fulfilled" ? pipelineCounts.value : {},
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
