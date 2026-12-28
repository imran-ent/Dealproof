"use client";

import { useEffect, useRef, useState } from "react";
import type { SponsorReportData } from "@/lib/youtube";

const ACCENTS = [
  { name: "Emerald", hex: "#10b981", soft: "#ecfdf5", text: "#047857" },
  { name: "Royal", hex: "#2563eb", soft: "#eff6ff", text: "#1d4ed8" },
  { name: "Violet", hex: "#7c3aed", soft: "#f5f3ff", text: "#6d28d9" },
  { name: "Amber", hex: "#d97706", soft: "#fffbeb", text: "#b45309" },
  { name: "Obsidian", hex: "#18181b", soft: "#f4f4f5", text: "#18181b" },
];

const MILESTONE_PRESETS = [
  { label: "Day 7 Check-In", value: "Day 7 Check-In (7-Day Post-Launch)" },
  { label: "Day 30 Wrap-Up", value: "Day 30 Final Wrap-Up (30-Day Post-Launch)" },
  { label: "Live Snapshot", value: "Live Performance Snapshot" },
];

function extractVideoIdClient(url: string): string | null {
  const regex =
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
  const match = url.match(regex);
  return match ? match[1] : null;
}

function buildAutoTakeaway(report: SponsorReportData, brandName: string): string {
  const parts: string[] = [];

  if (report.guaranteeProgress >= 100) {
    parts.push(
      `Campaign exceeded its contracted view target at ${report.guaranteeProgress}% (${report.views.toLocaleString()} views).`
    );
  } else if (report.guaranteeProgress >= 75) {
    parts.push(
      `Campaign is pacing strongly at ${report.guaranteeProgress}% of the contracted view target (${report.views.toLocaleString()} views).`
    );
  } else {
    parts.push(
      `Campaign is currently at ${report.views.toLocaleString()} views (${report.guaranteeProgress}% of target) and continues to accumulate organic views.`
    );
  }

  if (report.vsBaselinePercent !== null) {
    if (report.vsBaselinePercent >= 10) {
      parts.push(
        `Outperformed the channel's recent 10-video average by +${report.vsBaselinePercent}%.`
      );
    } else if (report.vsBaselinePercent <= -10) {
      parts.push(
        `Currently tracking ${report.vsBaselinePercent}% vs. the channel's recent 10-video baseline.`
      );
    } else {
      parts.push(`Tracking in line with the channel's recent 10-video baseline.`);
    }
  }

  if (report.effectiveCpm > 0) {
    parts.push(
      `Delivered ${brandName} an effective CPM of $${report.effectiveCpm} with a ${report.engagementRate}% engagement rate.`
    );
  }

  return parts.join(" ");
}

export default function Home() {
  // Section 1: Video Link & Core Deal
  const [videoUrl, setVideoUrl] = useState("");
  const [brandName, setBrandName] = useState("NordVPN");
  const [dealValue, setDealValue] = useState("5000");
  const [guaranteedViews, setGuaranteedViews] = useState("100000");

  // Section 2: Agency Branding & Milestone
  const [agencyLogo, setAgencyLogo] = useState<string | null>(null);
  const [accentIdx, setAccentIdx] = useState(0);
  const [agencyName, setAgencyName] = useState("Apex Creator Talent");
  const [contactEmail, setContactEmail] = useState("partnerships@apextalent.co");
  const [reportingPeriod, setReportingPeriod] = useState(
    "Day 7 Check-In (7-Day Post-Launch)"
  );
  const [invoiceUrl, setInvoiceUrl] = useState("https://stripe.com");

  // Section 3: Placement & Proof
  const [deliverables, setDeliverables] = useState(
    "1x Dedicated Mid-Roll Integration + Pinned Comment + Description Link"
  );
  const [placementType, setPlacementType] = useState("Mid-roll read");
  const [timestampDuration, setTimestampDuration] = useState("04:12 – 05:05 (53s)");
  const [clipLink, setClipLink] = useState("");

  // Section 4: Optional Studio Metrics & Renewal Notes (Hidden in PDF if blank)
  const [impressionsCtr, setImpressionsCtr] = useState("");
  const [retentionAtAd, setRetentionAtAd] = useState("");
  const [trackedClicks, setTrackedClicks] = useState("");
  const [conversions, setConversions] = useState("");
  const [audienceFit, setAudienceFit] = useState("");
  const [customTakeaway, setCustomTakeaway] = useState("");
  const [whatWorked, setWhatWorked] = useState("");
  const [round2Optimization, setRound2Optimization] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");

  // Report State
  const [rawReport, setRawReport] = useState<SponsorReportData | null>(null);
  const [selectedCommentIds, setSelectedCommentIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const lastFetchedIdRef = useRef<string | null>(null);
  const reportPreviewRef = useRef<HTMLDivElement | null>(null);
  const accent = ACCENTS[accentIdx];

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError("Logo image must be under 2MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAgencyLogo(reader.result);
        setError("");
      }
    };
    reader.readAsDataURL(file);
  }

  async function runFetch(
    url: string,
    brand: string,
    value: string,
    target: string,
    scrollAfter = false
  ) {
    const videoId = extractVideoIdClient(url);
    if (!videoId) return;

    setLoading(true);
    setError("");
    lastFetchedIdRef.current = videoId;

    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoUrl: url,
          brandName: brand,
          dealValue: Number(value) || 0,
          guaranteedViews: Number(target) || 0,
        }),
      });

      const data: SponsorReportData & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate report");

      setRawReport(data);
      setSelectedCommentIds(data.notableComments.slice(0, 2).map((c) => c.id));

      // Auto-suggest milestone label based on video age
      const ageDays = Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(data.publishedAt).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      );
      if (ageDays >= 21) {
        setReportingPeriod("Day 30 Final Wrap-Up (30-Day Post-Launch)");
      } else if (ageDays >= 4) {
        setReportingPeriod("Day 7 Check-In (7-Day Post-Launch)");
      } else {
        setReportingPeriod("Live Performance Snapshot");
      }

      if (scrollAfter) {
        setTimeout(() => {
          reportPreviewRef.current?.scrollIntoView({ behavior: "smooth" });
        }, 100);
      }
    } catch (err) {
      lastFetchedIdRef.current = null;
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }

  // AUTO-FETCH as soon as a new valid YouTube URL is pasted or typed
  useEffect(() => {
    const videoId = extractVideoIdClient(videoUrl);
    if (!videoId || videoId === lastFetchedIdRef.current) return;

    const timer = setTimeout(() => {
      runFetch(videoUrl, brandName, dealValue, guaranteedViews, false);
    }, 450);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoUrl]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    const currentId = extractVideoIdClient(videoUrl);

    if (rawReport && currentId && rawReport.videoId === currentId) {
      reportPreviewRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    await runFetch(videoUrl, brandName, dealValue, guaranteedViews, true);
  }

  async function handleDemo() {
    const demoUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    setVideoUrl(demoUrl);
    setBrandName("NordVPN");
    setDealValue("5000");
    setGuaranteedViews("100000");
    await runFetch(demoUrl, "NordVPN", "5000", "100000", true);
  }

  function toggleComment(id: string) {
    setSelectedCommentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  // Recalculate CPM & Guarantee Progress live without extra API calls
  const numDeal = Number(dealValue) || 0;
  const numTarget = Number(guaranteedViews) || 0;

  const report: SponsorReportData | null = rawReport
    ? {
        ...rawReport,
        effectiveCpm:
          rawReport.views > 0
            ? Number(((numDeal / rawReport.views) * 1000).toFixed(2))
            : 0,
        guaranteeProgress:
          numTarget > 0
            ? Number(((rawReport.views / numTarget) * 100).toFixed(1))
            : 0,
      }
    : null;

  function handleCopySummary() {
    if (!report) return;
    const text = `YouTube Sponsorship Report (${reportingPeriod}): ${brandName} × ${report.channelTitle}
Views: ${report.views.toLocaleString()}${
      report.vsBaselinePercent !== null
        ? ` (${report.vsBaselinePercent >= 0 ? "+" : ""}${report.vsBaselinePercent}% vs. baseline)`
        : ""
    }
Effective CPM: $${report.effectiveCpm} | Engagement: ${report.engagementRate}%
View Guarantee: ${report.guaranteeProgress}% achieved (${numTarget.toLocaleString()} target)
Video: ${report.videoUrl}${invoiceUrl ? `\nInvoice: ${invoiceUrl}` : ""}`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const clickCtrFromViews =
    report && Number(trackedClicks) > 0 && report.views > 0
      ? ((Number(trackedClicks) / report.views) * 100).toFixed(2)
      : null;

  const displayedComments =
    report?.notableComments.filter((c) => selectedCommentIds.includes(c.id)) ||
    [];

  const finalTakeaway = report
    ? customTakeaway.trim() || buildAutoTakeaway(report, brandName)
    : "";

  const daysSincePublish = report
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(report.publishedAt).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : null;

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 selection:bg-emerald-500/30 print:min-h-0 print:bg-white print:text-zinc-900">
      {/* Subtle Top Ambient Glow — Hidden in PDF */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-80 opacity-40 print:hidden"
        style={{
          background:
            "radial-gradient(60% 100% at 50% 0%, rgba(16, 185, 129, 0.16) 0%, rgba(9, 9, 11, 0) 100%)",
        }}
      />

      {/* STICKY TOP NAVBAR — Hidden in PDF */}
      <nav className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#09090B]/80 backdrop-blur-xl print:hidden">
        <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-sm shadow-emerald-500/20">
              <svg
                className="w-4 h-4 text-black"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <span className="font-semibold tracking-tight text-sm text-white">
              DealProof
            </span>
            <span className="hidden sm:inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-400 border border-white/[0.08]">
              YouTube Sponsor Report Builder
            </span>
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={loading}
            className="text-xs px-3.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 transition cursor-pointer"
          >
            Try Sample Video
          </button>
        </div>
      </nav>

      {/* MAIN WORKSPACE */}
      <main className="relative max-w-5xl mx-auto px-5 py-8 space-y-8 print:max-w-none print:p-0 print:space-y-0">
        {/* HERO TITLE — Hidden in PDF */}
        <div className="text-center max-w-2xl mx-auto space-y-2 print:hidden">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white">
            Generate a client-ready sponsorship PDF in seconds.
          </h1>
          <p className="text-xs md:text-sm text-zinc-400">
            Paste any YouTube link—live stats, channel baseline, and comments
            auto-load instantly while you customize the details below.
          </p>
        </div>

        {/* FULL VISIBLE TOP-TO-BOTTOM FORM — Hidden in PDF */}
        <form
          onSubmit={handleGenerate}
          className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 shadow-2xl shadow-black/40 print:hidden space-y-7"
        >
          {/* SECTION 1: YOUTUBE LINK & DEAL */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-2.5">
              <span className="h-5 w-5 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="text-sm font-semibold text-white">
                Video Link & Deal Terms
              </h2>
              <span className="text-[11px] text-emerald-400/90 ml-auto">
                Auto-fetches on paste
              </span>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-300">
                YouTube Video URL
              </label>
              <input
                type="url"
                placeholder="Paste any YouTube link (https://www.youtube.com/watch?v=...)"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className="w-full bg-[#09090B] border border-white/[0.12] focus:border-emerald-500/70 focus:ring-2 focus:ring-emerald-500/15 outline-none rounded-xl px-4 py-3 text-sm text-white placeholder:text-zinc-600 transition"
                required
              />

              {/* Live Auto-Fetch Status Indicator */}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-emerald-400 pt-0.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Auto-fetching live views, baseline & comments...</span>
                </div>
              )}

              {!loading && report && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 rounded-xl px-3.5 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold">✓ Loaded:</span>
                    <span className="truncate font-medium text-white">
                      {report.channelTitle}
                    </span>
                    <span className="text-emerald-300/80 whitespace-nowrap">
                      • {report.views.toLocaleString()} views ({daysSincePublish}d
                      live)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      reportPreviewRef.current?.scrollIntoView({
                        behavior: "smooth",
                      })
                    }
                    className="text-[11px] font-semibold underline hover:text-white cursor-pointer shrink-0"
                  >
                    Jump to PDF Preview ↓
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Sponsor / Brand Name
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] focus:border-emerald-500/60 outline-none rounded-xl px-3.5 py-2.5 text-sm text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Deal Value (USD)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-zinc-500">
                    $
                  </span>
                  <input
                    type="number"
                    value={dealValue}
                    onChange={(e) => setDealValue(e.target.value)}
                    className="w-full bg-[#09090B] border border-white/[0.1] focus:border-emerald-500/60 outline-none rounded-xl pl-7 pr-3.5 py-2.5 text-sm text-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Contracted View Target
                </label>
                <input
                  type="number"
                  value={guaranteedViews}
                  onChange={(e) => setGuaranteedViews(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] focus:border-emerald-500/60 outline-none rounded-xl px-3.5 py-2.5 text-sm text-white"
                  required
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: AGENCY BRANDING & REPORT MILESTONE */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-2.5">
              <span className="h-5 w-5 rounded-full bg-white/[0.08] text-zinc-300 text-[11px] font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="text-sm font-semibold text-white">
                Agency Branding & Report Type
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-zinc-400 mr-1">
                Report Milestone:
              </span>
              {MILESTONE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setReportingPeriod(preset.value)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition cursor-pointer ${
                    reportingPeriod === preset.value
                      ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300 font-medium"
                      : "bg-[#09090B] border-white/[0.08] text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Agency Name
                </label>
                <input
                  type="text"
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Reporting Period Label
                </label>
                <input
                  type="text"
                  value={reportingPeriod}
                  onChange={(e) => setReportingPeriod(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Invoice Payment Link (Stripe / PayPal / Wise)
                </label>
                <input
                  type="url"
                  value={invoiceUrl}
                  onChange={(e) => setInvoiceUrl(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
            </div>

            {/* Logo Upload + Accent Color Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#09090B] border border-white/[0.08] rounded-xl p-3.5">
              <div className="flex items-center gap-3">
                {agencyLogo ? (
                  <img
                    src={agencyLogo}
                    alt="Agency logo"
                    className="h-9 w-9 rounded-lg object-contain bg-white p-1 border border-zinc-700"
                  />
                ) : (
                  <div className="h-9 w-9 rounded-lg bg-white/[0.04] border border-dashed border-zinc-700 flex items-center justify-center text-zinc-500 text-xs">
                    Logo
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label className="text-xs px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 transition cursor-pointer">
                    {agencyLogo ? "Change Agency Logo" : "+ Upload Agency Logo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {agencyLogo && (
                    <button
                      type="button"
                      onClick={() => setAgencyLogo(null)}
                      className="text-xs text-zinc-500 hover:text-red-400 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-zinc-400">PDF Accent:</span>
                {ACCENTS.map((c, idx) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setAccentIdx(idx)}
                    title={c.name}
                    className={`h-5 w-5 rounded-full transition cursor-pointer ${
                      accentIdx === idx
                        ? "ring-2 ring-white ring-offset-2 ring-offset-[#09090B] scale-110"
                        : "opacity-60 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* SECTION 3: PLACEMENT & PROOF OF DELIVERY */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-2.5">
              <span className="h-5 w-5 rounded-full bg-white/[0.08] text-zinc-300 text-[11px] font-bold flex items-center justify-center">
                3
              </span>
              <h2 className="text-sm font-semibold text-white">
                Placement & Proof of Delivery
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="md:col-span-3">
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Deliverables Completed
                </label>
                <input
                  type="text"
                  value={deliverables}
                  onChange={(e) => setDeliverables(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Placement Type
                </label>
                <input
                  type="text"
                  value={placementType}
                  onChange={(e) => setPlacementType(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Timestamp / Duration
                </label>
                <input
                  type="text"
                  value={timestampDuration}
                  onChange={(e) => setTimestampDuration(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Clip / Screenshot Link (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={clipLink}
                  onChange={(e) => setClipLink(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3.5 py-2 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {/* SECTION 4: OPTIONAL STUDIO METRICS & RENEWAL NOTES */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b border-white/[0.07] pb-2.5">
              <span className="h-5 w-5 rounded-full bg-white/[0.08] text-zinc-300 text-[11px] font-bold flex items-center justify-center">
                4
              </span>
              <h2 className="text-sm font-semibold text-white">
                Studio Metrics & Renewal Notes
              </h2>
              <span className="text-[11px] text-zinc-500 ml-auto">
                Optional — blank fields auto-hide in PDF
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Impressions & CTR
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1.2M | 7.4%"
                  value={impressionsCtr}
                  onChange={(e) => setImpressionsCtr(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  AVD / Retention at Ad
                </label>
                <input
                  type="text"
                  placeholder="e.g. 08:42 | 64%"
                  value={retentionAtAd}
                  onChange={(e) => setRetentionAtAd(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Tracked UTM Clicks
                </label>
                <input
                  type="number"
                  placeholder="e.g. 4250"
                  value={trackedClicks}
                  onChange={(e) => setTrackedClicks(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Conversions / ROI
                </label>
                <input
                  type="text"
                  placeholder="e.g. 142 orders"
                  value={conversions}
                  onChange={(e) => setConversions(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Top Geographies & Audience Fit
                </label>
                <input
                  type="text"
                  placeholder="e.g. US (44%), UK (16%), India (14%) • 18–34 Tech"
                  value={audienceFit}
                  onChange={(e) => setAudienceFit(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Custom Takeaway (Auto-written from live stats if blank)
                </label>
                <input
                  type="text"
                  placeholder="Leave blank for automatic data-backed summary..."
                  value={customTakeaway}
                  onChange={(e) => setCustomTakeaway(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  What Worked
                </label>
                <input
                  type="text"
                  placeholder="e.g. Live product walkthrough inside main workflow"
                  value={whatWorked}
                  onChange={(e) => setWhatWorked(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Optimization for Round 2
                </label>
                <input
                  type="text"
                  placeholder="e.g. Add 10s verbal hook at 00:45"
                  value={round2Optimization}
                  onChange={(e) => setRound2Optimization(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Renewal Follow-Up Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Q1 slots open for a 3-video renewal package"
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  className="w-full bg-[#09090B] border border-white/[0.1] rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-600"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5">
              {error}
            </div>
          )}

          {/* BOTTOM ACTION BAR */}
          <div className="pt-2 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-xs text-zinc-400">
              {report
                ? "Stats are live—all edits above update your PDF preview in real time."
                : "Paste a YouTube link above to auto-load stats, or click Generate Report."}
            </p>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {report && (
                <button
                  type="button"
                  onClick={() =>
                    runFetch(videoUrl, brandName, dealValue, guaranteedViews, true)
                  }
                  disabled={loading}
                  className="flex-1 sm:flex-none px-4 py-3 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-zinc-200 font-medium text-xs rounded-xl transition cursor-pointer"
                >
                  Refresh Stats
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="flex-1 sm:flex-none px-8 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-sm rounded-xl transition disabled:opacity-50 cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                {loading
                  ? "Pulling Live YouTube Stats..."
                  : report
                  ? "View Report Preview ↓"
                  : "Generate Report →"}
              </button>
            </div>
          </div>
        </form>

        {/* COMMENT PICKER — Hidden in PDF */}
        {report && report.notableComments.length > 0 && (
          <section className="bg-[#111114] border border-white/[0.08] rounded-2xl p-5 space-y-3 print:hidden">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-white">
                Select Viewer Comments to Feature in Section 04
              </p>
              <span className="text-[11px] text-zinc-400">
                Video Age: {daysSincePublish} day
                {daysSincePublish === 1 ? "" : "s"} live
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {report.notableComments.map((c) => {
                const active = selectedCommentIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition ${
                      active
                        ? "bg-emerald-500/10 border-emerald-500/40 text-zinc-100"
                        : "bg-[#09090B] border-white/[0.08] text-zinc-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => toggleComment(c.id)}
                      className="mt-0.5 accent-emerald-500"
                    />
                    <div>
                      <span className="font-semibold text-zinc-200">
                        {c.author}
                      </span>
                      {c.mentionsBrand && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                          Mentions {brandName}
                        </span>
                      )}
                      <p className="mt-0.5 line-clamp-2">“{c.text}”</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* WYSIWYG DOCUMENT ACTION BAR & EXECUTIVE SHEET */}
        {report && (
          <div ref={reportPreviewRef} className="space-y-3 print:space-y-0 scroll-mt-20">
            {/* Action Bar — Hidden in PDF */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 print:hidden">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Live 1-Page A4 PDF Preview — Ready to export</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-3.5 py-2 text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 rounded-xl transition cursor-pointer"
                >
                  {copied ? "Copied!" : "Copy Text Summary"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 text-xs font-semibold bg-white text-black hover:bg-zinc-200 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export 1-Page PDF
                </button>
              </div>
            </div>

            {/* CRISP WHITE EXECUTIVE DOCUMENT SHEET */}
            <article className="bg-white text-zinc-900 rounded-2xl shadow-2xl shadow-black/60 overflow-hidden border border-zinc-200 print:rounded-none print:shadow-none print:border-0">
              <div className="h-1.5 w-full" style={{ backgroundColor: accent.hex }} />

              <div className="p-7 md:p-9 print:px-7 print:py-5 space-y-5 print:space-y-3.5">
                {/* HEADER */}
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 print:pb-3">
                  <div className="flex items-center gap-3.5">
                    {agencyLogo && (
                      <img
                        src={agencyLogo}
                        alt={agencyName}
                        className="h-11 w-11 print:h-10 print:w-10 rounded-lg object-contain bg-zinc-50 p-1 border border-zinc-200 shrink-0"
                      />
                    )}
                    <div className="space-y-0.5">
                      <p
                        className="text-[10px] font-bold uppercase tracking-widest"
                        style={{ color: accent.text }}
                      >
                        YouTube Sponsorship Report
                      </p>
                      <h2 className="text-xl md:text-2xl print:text-xl font-bold tracking-tight text-zinc-950">
                        {brandName} × {report.channelTitle}
                      </h2>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-500">
                        <span>
                          <strong className="text-zinc-800">Period:</strong>{" "}
                          {reportingPeriod}
                        </span>
                        <span>
                          <strong className="text-zinc-800">Prepared By:</strong>{" "}
                          {agencyName}
                        </span>
                        {contactEmail && (
                          <span>
                            <strong className="text-zinc-800">Contact:</strong>{" "}
                            {contactEmail}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full border"
                      style={{
                        backgroundColor: accent.soft,
                        color: accent.text,
                        borderColor: `${accent.hex}33`,
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: accent.hex }}
                      />
                      Verified Live via YouTube API
                    </span>
                    <p className="text-[10px] text-zinc-400 mt-1">
                      Generated{" "}
                      {new Date().toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </header>

                {/* 01 • EXECUTIVE SUMMARY */}
                <section className="space-y-1.5 break-inside-avoid">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    01 • Executive Summary
                  </h3>
                  <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3.5 print:p-3 space-y-1.5 text-xs text-zinc-700">
                    {deliverables && (
                      <p>
                        <strong className="text-zinc-950">Deliverables:</strong>{" "}
                        {deliverables}
                      </p>
                    )}
                    <p>
                      <strong className="text-zinc-950">Headline Result:</strong>{" "}
                      {report.views.toLocaleString()} views
                      {report.vsBaselinePercent !== null && (
                        <span
                          className="ml-1 font-semibold"
                          style={{
                            color:
                              report.vsBaselinePercent >= 0
                                ? accent.text
                                : "#b45309",
                          }}
                        >
                          ({report.vsBaselinePercent >= 0 ? "+" : ""}
                          {report.vsBaselinePercent}% vs. channel average)
                        </span>
                      )}
                      {Number(trackedClicks) > 0 &&
                        `, ${Number(trackedClicks).toLocaleString()} tracked clicks`}
                      {conversions && `, ${conversions}`}
                    </p>
                    <p>
                      <strong className="text-zinc-950">Takeaway:</strong>{" "}
                      {finalTakeaway}
                    </p>
                  </div>
                </section>

                {/* 02 • PLACEMENT & PROOF OF DELIVERY */}
                <section className="space-y-1.5 break-inside-avoid">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    02 • Placement & Proof of Delivery
                  </h3>
                  <div className="flex flex-col sm:flex-row print:flex-row gap-3.5 items-center bg-zinc-50 border border-zinc-200/80 rounded-xl p-3.5 print:p-3">
                    <img
                      src={report.thumbnail}
                      alt={report.title}
                      className="w-full sm:w-36 print:w-32 rounded-lg object-cover border border-zinc-200 shrink-0"
                    />
                    <div className="w-full overflow-x-auto">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="border-b border-zinc-200 text-zinc-500">
                            <th className="py-1 pr-3 font-semibold">
                              Video Title & Link
                            </th>
                            <th className="py-1 pr-3 font-semibold">Published</th>
                            <th className="py-1 pr-3 font-semibold">Placement</th>
                            <th className="py-1 pr-3 font-semibold">Timestamp</th>
                            {clipLink && (
                              <th className="py-1 font-semibold">Proof</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="text-zinc-800">
                            <td className="py-1.5 pr-3 font-medium">
                              <a
                                href={report.videoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline decoration-zinc-400 hover:text-black"
                              >
                                {report.title}
                              </a>
                            </td>
                            <td className="py-1.5 pr-3 whitespace-nowrap text-zinc-600">
                              {new Date(report.publishedAt).toLocaleDateString(
                                "en-US",
                                { year: "numeric", month: "short", day: "numeric" }
                              )}
                            </td>
                            <td className="py-1.5 pr-3 text-zinc-600">
                              {placementType}
                            </td>
                            <td className="py-1.5 pr-3 whitespace-nowrap text-zinc-600">
                              {timestampDuration}
                            </td>
                            {clipLink && (
                              <td className="py-1.5">
                                <a
                                  href={clipLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline font-medium"
                                  style={{ color: accent.text }}
                                >
                                  View Clip
                                </a>
                              </td>
                            )}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>

                {/* 03 • PERFORMANCE METRICS */}
                <section className="space-y-2 break-inside-avoid">
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                    03 • Performance Metrics (vs. Channel Baseline)
                  </h3>

                  <div className="grid grid-cols-2 md:grid-cols-4 print:grid-cols-4 gap-2.5">
                    <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 print:p-2.5">
                      <p className="text-[10px] font-medium text-zinc-500">
                        Total Views
                      </p>
                      <p className="text-lg font-bold text-zinc-950 mt-0.5 tabular-nums">
                        {report.views.toLocaleString()}
                      </p>
                      {report.channelBaselineViews && (
                        <p className="text-[10px] text-zinc-500">
                          Baseline: {report.channelBaselineViews.toLocaleString()}
                        </p>
                      )}
                    </div>

                    <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 print:p-2.5">
                      <p className="text-[10px] font-medium text-zinc-500">
                        Effective CPM
                      </p>
                      <p className="text-lg font-bold text-zinc-950 mt-0.5 tabular-nums">
                        ${report.effectiveCpm}
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        Deal: ${numDeal.toLocaleString()}
                      </p>
                    </div>

                    <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 print:p-2.5">
                      <p className="text-[10px] font-medium text-zinc-500">
                        Engagement Rate
                      </p>
                      <p className="text-lg font-bold text-zinc-950 mt-0.5 tabular-nums">
                        {report.engagementRate}%
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        {report.likes.toLocaleString()} likes •{" "}
                        {report.comments.toLocaleString()} comments
                      </p>
                    </div>

                    <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 print:p-2.5">
                      <p className="text-[10px] font-medium text-zinc-500">
                        Guarantee Status
                      </p>
                      <p
                        className="text-lg font-bold mt-0.5 tabular-nums"
                        style={{ color: accent.text }}
                      >
                        {report.guaranteeProgress}%
                      </p>
                      <p className="text-[10px] text-zinc-500">
                        Target: {numTarget.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 print:p-2.5 space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-zinc-600 font-medium">
                        Contracted View Guarantee Progress
                      </span>
                      <span
                        className="font-semibold tabular-nums"
                        style={{ color: accent.text }}
                      >
                        {report.views.toLocaleString()} /{" "}
                        {numTarget.toLocaleString()} views (
                        {report.guaranteeProgress}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-zinc-200 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(report.guaranteeProgress, 100)}%`,
                          backgroundColor: accent.hex,
                        }}
                      />
                    </div>
                  </div>

                  {/* Optional Studio Metrics */}
                  {(impressionsCtr ||
                    retentionAtAd ||
                    Number(trackedClicks) > 0 ||
                    conversions) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-2 text-[11px] bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 text-zinc-700">
                      {impressionsCtr && (
                        <p>
                          <strong className="text-zinc-950">
                            Impressions & CTR:
                          </strong>{" "}
                          {impressionsCtr}
                        </p>
                      )}
                      {retentionAtAd && (
                        <p>
                          <strong className="text-zinc-950">
                            AVD / Retention at Ad:
                          </strong>{" "}
                          {retentionAtAd}
                        </p>
                      )}
                      {Number(trackedClicks) > 0 && (
                        <p>
                          <strong className="text-zinc-950">
                            Tracked Clicks:
                          </strong>{" "}
                          {Number(trackedClicks).toLocaleString()}
                          {clickCtrFromViews && ` (${clickCtrFromViews}% of views)`}
                        </p>
                      )}
                      {conversions && (
                        <p>
                          <strong className="text-zinc-950">
                            Conversions / Revenue:
                          </strong>{" "}
                          {conversions}
                        </p>
                      )}
                    </div>
                  )}
                </section>

                {/* 04 • AUDIENCE & SENTIMENT */}
                {(audienceFit || displayedComments.length > 0) && (
                  <section className="space-y-1.5 break-inside-avoid">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                      04 • Audience & Sentiment Snapshot
                    </h3>
                    <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3.5 print:p-3 space-y-2 text-xs text-zinc-700">
                      {audienceFit && (
                        <p className="text-[11px]">
                          <strong className="text-zinc-950">
                            Top Geographies & Fit:
                          </strong>{" "}
                          {audienceFit}
                        </p>
                      )}
                      {displayedComments.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-2.5">
                          {displayedComments.map((c) => (
                            <blockquote
                              key={c.id}
                              className="border-l-2 pl-2.5 py-0.5 text-[11px] text-zinc-700"
                              style={{ borderColor: accent.hex }}
                            >
                              “{c.text}”
                              <footer className="text-[10px] text-zinc-400 mt-0.5">
                                — {c.author} ({c.likes.toLocaleString()} likes)
                              </footer>
                            </blockquote>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* 05 • NEXT STEPS & RENEWAL */}
                {(whatWorked || round2Optimization || followUpNote) && (
                  <section className="space-y-1.5 break-inside-avoid">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                      05 • Next Steps & Renewal Note
                    </h3>
                    <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-3.5 print:p-3 space-y-1.5 text-[11px] text-zinc-700">
                      {whatWorked && (
                        <p>
                          <strong className="text-zinc-950">What Worked:</strong>{" "}
                          {whatWorked}
                        </p>
                      )}
                      {round2Optimization && (
                        <p>
                          <strong className="text-zinc-950">
                            Round 2 Optimization:
                          </strong>{" "}
                          {round2Optimization}
                        </p>
                      )}
                      {followUpNote && (
                        <p>
                          <strong className="text-zinc-950">Follow-Up:</strong>{" "}
                          {followUpNote}
                        </p>
                      )}
                    </div>
                  </section>
                )}

                {/* DOCUMENT FOOTER + CLICKABLE INVOICE CTA */}
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3.5 text-[11px] break-inside-avoid">
                  <div>
                    {invoiceUrl ? (
                      <>
                        <p className="font-bold text-zinc-950">
                          Invoice Ready: ${numDeal.toLocaleString()} USD
                        </p>
                        <p className="text-[10px] text-zinc-500">{invoiceUrl}</p>
                      </>
                    ) : (
                      <p className="text-[10px] text-zinc-400">
                        Verified live via YouTube Data API v3
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[9px] text-zinc-400">
                      Powered by DealProof
                    </span>
                    {invoiceUrl && (
                      <a
                        href={invoiceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-1.5 text-white font-semibold rounded-lg text-[11px]"
                        style={{ backgroundColor: accent.hex }}
                      >
                        Pay Invoice Online →
                      </a>
                    )}
                  </div>
                </footer>
              </div>
            </article>
          </div>
        )}
      </main>
    </div>
  );
}
