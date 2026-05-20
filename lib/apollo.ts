const APOLLO_BASE = "https://api.apollo.io/api/v1";

const headers = () => ({
  "Content-Type": "application/json",
  "X-Api-Key": process.env.APOLLO_API_KEY ?? "",
});

export async function getSequences() {
  const res = await fetch(`${APOLLO_BASE}/emailer_campaigns/search`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ per_page: 50 }),
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Apollo sequences: ${res.status}`);
  const data = await res.json();
  return data.emailer_campaigns ?? [];
}

export async function getEmailMetrics() {
  const res = await fetch(`${APOLLO_BASE}/analytics/sync_report`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      metrics: [
        "num_emails_sent",
        "num_emails_delivered",
        "num_emails_opened",
        "num_emails_replied",
        "num_emails_bounced",
        "percent_emails_replied",
        "num_contacts_added_to_sequence",
      ],
      date_range: { modality: "last_30_days" },
    }),
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Apollo analytics: ${res.status}`);
  return res.json();
}

export async function getDomainMetrics() {
  const res = await fetch(`${APOLLO_BASE}/analytics/sync_report`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      metrics: [
        "num_emails_sent",
        "num_emails_bounced",
        "num_emails_replied",
        "percent_emails_replied",
      ],
      group_by: ["send_from_domain"],
      date_range: { modality: "last_30_days" },
    }),
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Apollo domain metrics: ${res.status}`);
  return res.json();
}

export async function enrichPerson(email: string, firstName?: string, lastName?: string, companyName?: string) {
  const res = await fetch(`${APOLLO_BASE}/people/match`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({ email, first_name: firstName, last_name: lastName, organization_name: companyName }),
  });
  if (!res.ok) throw new Error(`Apollo enrich: ${res.status}`);
  return res.json();
}
