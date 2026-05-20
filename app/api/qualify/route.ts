import { NextRequest, NextResponse } from "next/server";
import { enrichPerson } from "@/lib/apollo";
import { upsertPersonRecord } from "@/lib/attio";
import { postSlackMessage, verifySlackSignature, checkIcpQualified, classifySize } from "@/lib/slack";

// Slack sends a URL verification challenge on first setup
// and then event payloads for messages
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const timestamp = req.headers.get("x-slack-request-timestamp") ?? "";
  const signature = req.headers.get("x-slack-signature") ?? "";

  if (!verifySlackSignature(rawBody, timestamp, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(rawBody);

  // Slack URL verification handshake
  if (payload.type === "url_verification") {
    return NextResponse.json({ challenge: payload.challenge });
  }

  if (payload.type !== "event_callback") {
    return NextResponse.json({ ok: true });
  }

  const event = payload.event;

  // Only process messages in the signups channel (not bot messages)
  if (event.type !== "message" || event.subtype === "bot_message") {
    return NextResponse.json({ ok: true });
  }

  const channelId = process.env.SLACK_SIGNUPS_CHANNEL_ID;
  if (channelId && event.channel !== channelId) {
    return NextResponse.json({ ok: true });
  }

  // Parse signup info from Slack message text
  // Expected format from PostHog/product: "New signup: Name | Email | Company"
  const text: string = event.text ?? "";
  const emailMatch = text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
  const email = emailMatch?.[0];

  if (!email) {
    return NextResponse.json({ ok: true });
  }

  // Fire-and-forget enrichment + routing (respond to Slack quickly)
  qualifyAndRoute(email, text).catch(console.error);

  return NextResponse.json({ ok: true });
}

async function qualifyAndRoute(email: string, rawText: string) {
  const dahliaId = process.env.SLACK_DAHLIA_USER_ID ?? "";
  const clarenceId = process.env.SLACK_CLARENCE_USER_ID ?? "";
  const channel = process.env.SLACK_SIGNUPS_CHANNEL_ID ?? "";

  let enriched: Record<string, unknown> = {};
  let qualified = false;
  let sizeClass: "enterprise" | "smb" | "too_small" = "too_small";

  try {
    const result = await enrichPerson(email);
    enriched = result.person ?? {};

    const techStack: string[] = (enriched.organization_current_technologies as string[]) ?? [];
    const employeeCount = (enriched.employment_history as { current: boolean; organization?: { estimated_num_employees?: number } }[])
      ?.find((e) => e.current)?.organization?.estimated_num_employees ?? 0;

    qualified = checkIcpQualified(techStack);
    sizeClass = classifySize(employeeCount);

    // Always upsert into Attio
    await upsertPersonRecord({
      email,
      firstName: String(enriched.first_name ?? ""),
      lastName: String(enriched.last_name ?? ""),
      jobTitle: String(enriched.title ?? ""),
      linkedin: String(enriched.linkedin_url ?? ""),
      icpTier: sizeClass === "enterprise" ? "Tier 1" : sizeClass === "smb" ? "Tier 2" : "Tier 3",
      outboundStatus: "Not Contacted",
      description: `Self-serve signup ${new Date().toISOString().slice(0, 10)}. ICP qualified: ${qualified}. Size: ${sizeClass}. Tech: ${(techStack).slice(0, 5).join(", ") || "unknown"}.`,
    });
  } catch (err) {
    console.error("Enrich/upsert error:", err);
  }

  const companyName = String(enriched.organization_name ?? "Unknown company");
  const personName = [enriched.first_name, enriched.last_name].filter(Boolean).join(" ") || email;
  const title = String(enriched.title ?? "Unknown title");
  const techStack = (enriched.organization_current_technologies as string[] | undefined) ?? [];

  if (!qualified || sizeClass === "too_small") {
    // Non-ICP — just tag it, no alert
    await postSlackMessage(channel, `✗ Non-ICP signup: ${personName} (${email}) — ${companyName}. Tagged in Attio, no action.`);
    return;
  }

  if (sizeClass === "enterprise") {
    // Enterprise → alert Dahlia
    const blocks = [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `🔥 *Enterprise signup* — <@${dahliaId}> this is yours\n\n*${personName}* — ${title}\n*${companyName}*\n📧 ${email}\n🛠 Tech stack: ${techStack.slice(0, 5).join(", ") || "see Apollo"}\n\nAdded to Attio (ICP Tier 1). SLA: respond within 24h.`,
        },
      },
    ];
    await postSlackMessage(channel, `Enterprise signup: ${personName} at ${companyName}`, blocks);
  } else {
    // SMB → alert Clarence
    const blocks = [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `⚡ *SMB signup* — <@${clarenceId}> this is yours\n\n*${personName}* — ${title}\n*${companyName}*\n📧 ${email}\n🛠 Tech stack: ${techStack.slice(0, 5).join(", ") || "see Apollo"}\n\nAdded to Attio (ICP Tier 2). Enroll in SMB sequence.`,
        },
      },
    ];
    await postSlackMessage(channel, `SMB signup: ${personName} at ${companyName}`, blocks);
  }
}
