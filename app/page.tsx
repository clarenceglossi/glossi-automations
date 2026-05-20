"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle, XCircle, TrendingUp, Mail, Zap } from "lucide-react";

interface Sequence {
  id: string;
  name: string;
  active: boolean;
  bounce_rate: number;
  open_rate: number;
  reply_rate: number;
  spam_block_rate: number;
  unique_delivered: number;
  status_reason: string | null;
}

interface Metrics {
  sequences: Sequence[];
  emailMetrics: {
    num_emails_sent: number;
    num_emails_delivered: number;
    num_emails_replied: number;
    num_emails_bounced: number;
  } | null;
  pipelineCounts: Record<string, number>;
  fetchedAt: string;
}

function CircuitBreakerBadge({ bounceRate, spamRate }: { bounceRate: number; spamRate: number }) {
  const tripped = bounceRate > 0.02 || spamRate > 0.01;
  const warning = !tripped && (bounceRate > 0.015 || spamRate > 0.008);
  if (tripped) return (
    <div className="flex items-center gap-2 bg-red-950 border border-red-700 rounded-xl px-4 py-3">
      <XCircle className="text-red-400 shrink-0" size={20} />
      <div>
        <p className="text-red-300 font-semibold text-sm">Circuit Breaker TRIPPED — Sends Halted</p>
        <p className="text-red-400 text-xs">Bounce {(bounceRate * 100).toFixed(1)}% (limit 2%) · Spam {(spamRate * 100).toFixed(1)}% (limit 1%)</p>
      </div>
    </div>
  );
  if (warning) return (
    <div className="flex items-center gap-2 bg-yellow-950 border border-yellow-700 rounded-xl px-4 py-3">
      <AlertTriangle className="text-yellow-400 shrink-0" size={20} />
      <div>
        <p className="text-yellow-300 font-semibold text-sm">Circuit Breaker WARNING</p>
        <p className="text-yellow-400 text-xs">Bounce {(bounceRate * 100).toFixed(1)}% · Spam {(spamRate * 100).toFixed(1)}%</p>
      </div>
    </div>
  );
  return (
    <div className="flex items-center gap-2 bg-green-950 border border-green-700 rounded-xl px-4 py-3">
      <CheckCircle className="text-green-400 shrink-0" size={20} />
      <div>
        <p className="text-green-300 font-semibold text-sm">Circuit Breaker CLEAR</p>
        <p className="text-green-400 text-xs">Bounce {(bounceRate * 100).toFixed(1)}% · Spam {(spamRate * 100).toFixed(1)}%</p>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub, icon: Icon, color }: { label: string; value: string | number; sub?: string; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-[#13131f] border border-[#2a2a3d] rounded-xl p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-gray-400 text-xs uppercase tracking-wider mb-1">{label}</p>
          <p className={`text-3xl font-bold ${color}`}>{value}</p>
          {sub && <p className="text-gray-500 text-xs mt-1">{sub}</p>}
        </div>
        <Icon className={`${color} opacity-60`} size={24} />
      </div>
    </div>
  );
}

function SequenceCard({ seq }: { seq: Sequence }) {
  const bounceColor = seq.bounce_rate > 0.05 ? "text-red-400" : seq.bounce_rate > 0.02 ? "text-yellow-400" : "text-green-400";
  const replyColor = seq.reply_rate > 0.05 ? "text-green-400" : seq.reply_rate > 0.02 ? "text-yellow-400" : "text-gray-400";
  return (
    <div className="bg-[#13131f] border border-[#2a2a3d] rounded-xl p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-white font-semibold text-sm">{seq.name}</p>
          <p className="text-gray-500 text-xs mt-0.5">{seq.unique_delivered.toLocaleString()} delivered</p>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full border ${seq.active ? "text-green-400 border-green-800 bg-green-950" : "text-gray-500 border-gray-700 bg-gray-900"}`}>
          {seq.status_reason ?? (seq.active ? "active" : "paused")}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div><p className="text-gray-500 text-xs">Open</p><p className="text-white font-semibold">{(seq.open_rate * 100).toFixed(1)}%</p></div>
        <div><p className="text-gray-500 text-xs">Reply</p><p className={`font-semibold ${replyColor}`}>{(seq.reply_rate * 100).toFixed(1)}%</p></div>
        <div><p className="text-gray-500 text-xs">Bounce</p><p className={`font-semibold ${bounceColor}`}>{(seq.bounce_rate * 100).toFixed(1)}%</p></div>
      </div>
      {seq.spam_block_rate > 0 && (
        <p className="text-red-400 text-xs mt-3">⚠ Spam blocked: {(seq.spam_block_rate * 100).toFixed(1)}%</p>
      )}
    </div>
  );
}

function PipelineBar({ counts }: { counts: Record<string, number> }) {
  const stages = [
    { key: "Not Contacted", color: "bg-gray-600" },
    { key: "In Sequence", color: "bg-blue-600" },
    { key: "Replied", color: "bg-purple-600" },
    { key: "Demo Booked", color: "bg-green-600" },
    { key: "Disqualified", color: "bg-red-800" },
    { key: "Opted Out", color: "bg-gray-800" },
  ];
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="bg-[#13131f] border border-[#2a2a3d] rounded-xl p-5">
      <p className="text-gray-400 text-xs uppercase tracking-wider mb-4">Pipeline by Stage</p>
      <div className="flex rounded-full overflow-hidden h-3 mb-4 bg-gray-800">
        {stages.map(({ key, color }) => counts[key] ? (
          <div key={key} className={`${color} transition-all`} style={{ width: `${(counts[key] / total) * 100}%` }} title={`${key}: ${counts[key]}`} />
        ) : null)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {stages.map(({ key, color }) => (
          <div key={key} className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${color} shrink-0`} />
            <span className="text-gray-400 text-xs truncate">{key}</span>
            <span className="text-white text-xs font-semibold ml-auto">{(counts[key] ?? 0).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    fetch("/api/metrics?t=" + Date.now())
      .then((r) => r.json())
      .then((data) => { setMetrics(data); setLoading(false); })
      .catch((e) => { setError(String(e)); setLoading(false); });
  };

  useEffect(() => { load(); }, []);

  const topBounceRate = metrics?.sequences.reduce((max, s) => Math.max(max, s.bounce_rate), 0) ?? 0;
  const topSpamRate = metrics?.sequences.reduce((max, s) => Math.max(max, s.spam_block_rate), 0) ?? 0;
  const em = metrics?.emailMetrics;

  return (
    <div className="min-h-screen bg-[#0d0d14] text-white">
      <div className="border-b border-[#2a2a3d] px-8 py-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Glossi Pipeline</h1>
          <p className="text-gray-500 text-xs mt-0.5">
            {metrics?.fetchedAt ? `Updated ${new Date(metrics.fetchedAt).toLocaleTimeString()}` : "Loading..."}
          </p>
        </div>
        <button onClick={load} className="text-xs text-gray-400 border border-[#2a2a3d] rounded-lg px-3 py-1.5 hover:bg-[#1a1a2e] transition">
          Refresh
        </button>
      </div>

      <div className="px-8 py-6 space-y-6 max-w-5xl mx-auto">
        {loading && <p className="text-gray-500 text-sm animate-pulse">Loading metrics...</p>}
        {error && (
          <div className="bg-red-950 border border-red-700 rounded-xl p-4 text-sm text-red-300">
            Could not load metrics. Verify <code>APOLLO_API_KEY</code> and <code>ATTIO_API_KEY</code> are set in Vercel environment variables.
          </div>
        )}

        {metrics && (
          <>
            <CircuitBreakerBadge bounceRate={topBounceRate} spamRate={topSpamRate} />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Sent (30d)" value={(em?.num_emails_sent ?? 0).toLocaleString()} icon={Mail} color="text-blue-400" />
              <StatCard
                label="Delivered"
                value={(em?.num_emails_delivered ?? 0).toLocaleString()}
                sub={em ? `${(((em.num_emails_delivered) / (em.num_emails_sent || 1)) * 100).toFixed(0)}% delivery rate` : ""}
                icon={CheckCircle}
                color="text-green-400"
              />
              <StatCard
                label="Replied"
                value={(em?.num_emails_replied ?? 0).toLocaleString()}
                sub={em ? `${(((em.num_emails_replied) / (em.num_emails_sent || 1)) * 100).toFixed(1)}% reply rate` : ""}
                icon={TrendingUp}
                color="text-purple-400"
              />
              <StatCard
                label="Bounced"
                value={(em?.num_emails_bounced ?? 0).toLocaleString()}
                sub={em ? `${(((em.num_emails_bounced) / (em.num_emails_sent || 1)) * 100).toFixed(1)}% bounce rate` : ""}
                icon={AlertTriangle}
                color={topBounceRate > 0.02 ? "text-red-400" : "text-yellow-400"}
              />
            </div>

            <PipelineBar counts={metrics.pipelineCounts} />

            <div>
              <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Active Sequences</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {metrics.sequences.length === 0 && (
                  <p className="text-gray-600 text-sm">No sequences found.</p>
                )}
                {metrics.sequences.map((seq) => <SequenceCard key={seq.id} seq={seq} />)}
              </div>
            </div>

            {topBounceRate > 0.02 && (
              <div className="bg-[#13131f] border border-orange-800 rounded-xl p-5 flex items-start gap-3">
                <Zap className="text-orange-400 shrink-0 mt-0.5" size={18} />
                <div>
                  <p className="text-orange-300 font-semibold text-sm mb-1">Action Required — Domain Warmup</p>
                  <p className="text-gray-400 text-sm">
                    Bounce rate exceeds the 2% circuit-breaker threshold. Will needs to provision real mailboxes on{" "}
                    <code className="text-orange-300">goglossi.io</code> or <code className="text-orange-300">glossi.studio</code> and run 2-3 weeks of warmup before volume resumes.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
