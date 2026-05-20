const SLACK_BASE = "https://slack.com/api";

export async function postSlackMessage(channel: string, text: string, blocks?: object[]) {
  const body: Record<string, unknown> = { channel, text };
  if (blocks) body.blocks = blocks;

  const res = await fetch(`${SLACK_BASE}/chat.postMessage`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.SLACK_BOT_TOKEN ?? ""}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Slack post: ${res.status}`);
  return res.json();
}

export function verifySlackSignature(
  body: string,
  timestamp: string,
  signature: string
): boolean {
  // Slack signature verification — requires crypto
  // Returns true in dev if SLACK_SIGNING_SECRET is not set
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret) return true;

  const crypto = require("crypto");
  const sigBase = `v0:${timestamp}:${body}`;
  const computed = "v0=" + crypto.createHmac("sha256", secret).update(sigBase).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(signature));
}

// ICP tech stack keywords that signal a qualified signup
export const ICP_TECH_SIGNALS = [
  "solidworks", "rhinoceros", "rhino3d", "fusion 360", "fusion360",
  "creo", "catia", "nx cad", "siemens nx", "keyshot",
  "blender", "cinema 4d", "c4d", "unreal engine", "3ds max",
  "zbrush", "modo", "clo3d", "clo", "browzwear",
];

export function checkIcpQualified(techStack: string[]): boolean {
  const normalized = techStack.map((t) => t.toLowerCase());
  return ICP_TECH_SIGNALS.some((signal) =>
    normalized.some((tech) => tech.includes(signal))
  );
}

export function classifySize(employeeCount: number): "enterprise" | "smb" | "too_small" {
  if (employeeCount >= 50) return "enterprise";
  if (employeeCount >= 5) return "smb";
  return "too_small";
}
