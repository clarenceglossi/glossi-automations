const ATTIO_BASE = "https://api.attio.com/v2";

const headers = () => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${process.env.ATTIO_API_KEY ?? ""}`,
});

export async function getPipelineCounts() {
  const statuses = [
    "Not Contacted",
    "In Sequence",
    "Replied",
    "Demo Booked",
    "Disqualified",
    "Opted Out",
  ];

  const counts: Record<string, number> = {};

  await Promise.all(
    statuses.map(async (status) => {
      const res = await fetch(`${ATTIO_BASE}/objects/people/records/query`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          filter: {
            outbound_status: { "$eq": status },
          },
          limit: 1,
        }),
        next: { revalidate: 300 },
      });
      if (res.ok) {
        const data = await res.json();
        counts[status] = data.total ?? 0;
      } else {
        counts[status] = 0;
      }
    })
  );

  return counts;
}

export async function getRecentlyReplied(limit = 10) {
  const res = await fetch(`${ATTIO_BASE}/objects/people/records/query`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      filter: { outbound_status: { "$eq": "Replied" } },
      sorts: [{ attribute: "created_at", direction: "desc" }],
      limit,
    }),
    next: { revalidate: 120 },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.data ?? [];
}

export async function upsertPersonRecord(person: {
  email: string;
  firstName: string;
  lastName: string;
  jobTitle?: string;
  linkedin?: string;
  icpTier?: string;
  vertical?: string;
  outboundStatus?: string;
  description?: string;
}) {
  const values: Record<string, unknown> = {
    email_addresses: [{ email_address: person.email }],
    name: [{ first_name: person.firstName, last_name: person.lastName, full_name: `${person.firstName} ${person.lastName}` }],
  };
  if (person.jobTitle) values.job_title = person.jobTitle;
  if (person.linkedin) values.linkedin = person.linkedin;
  if (person.icpTier) values.icp_tier = person.icpTier;
  if (person.vertical) values.vertical = person.vertical;
  if (person.outboundStatus) values.outbound_status = person.outboundStatus;
  if (person.description) values.description = person.description;

  const res = await fetch(`${ATTIO_BASE}/objects/people/records`, {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify({
      data: { values },
      matching_attribute: "email_addresses",
    }),
  });
  if (!res.ok) throw new Error(`Attio upsert: ${res.status} ${await res.text()}`);
  return res.json();
}
