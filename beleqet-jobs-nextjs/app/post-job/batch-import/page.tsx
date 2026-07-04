"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Upload, FileText, CheckCircle, XCircle, Loader2, AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import Link from "next/link";

interface ImportRow {
  title: string;
  description: string;
  requirements?: string;
  location?: string;
  type?: string;
  category?: string;
  salaryMin?: string;
  salaryMax?: string;
  currency?: string;
  deadline?: string;
  experienceLevel?: string;
  qualification?: string;
  vacancies?: string;
}

interface ImportStatus {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | "PARTIAL";
  totalJobs: number;
  successCount: number;
  failCount: number;
  errors: { row: number; message: string }[] | null;
  createdAt: string;
  completedAt: string | null;
}

const JOB_TYPES = [
  { value: "FULL_TIME", label: "Full Time" },
  { value: "PART_TIME", label: "Part Time" },
  { value: "REMOTE", label: "Remote" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "CONTRACT", label: "Contract" },
];

const TEMPLATE_CSV = `title,description,requirements,location,type,salaryMin,salaryMax,currency,deadline,experienceLevel
"Senior Software Engineer","We are looking for a senior engineer...","5+ years experience","Addis Ababa",FULL_TIME,50000,120000,ETB,2025-12-31,Senior
"Junior Designer","Great opportunity for a creative designer","Portfolio required","Remote",REMOTE,15000,30000,ETB,2025-11-30,Junior`;

export default function BatchImportPage() {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [rawInput, setRawInput] = useState("");
  const [mode, setMode] = useState<"form" | "paste" | "progress">("form");
  const [importId, setImportId] = useState<string | null>(null);
  const [status, setStatus] = useState<ImportStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval>>();

  const addRow = useCallback(() => {
    setRows((prev) => [
      ...prev,
      { title: "", description: "", location: "Remote", type: "FULL_TIME", currency: "ETB" },
    ]);
  }, []);

  const removeRow = useCallback((idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const updateRow = useCallback((idx: number, field: keyof ImportRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: value } : r)));
  }, []);

  const parsePasted = useCallback(() => {
    setError("");
    try {
      const parsed: ImportRow[] = JSON.parse(rawInput);
      if (!Array.isArray(parsed)) throw new Error("Must be an array");
      setRows(parsed);
      setMode("form");
    } catch {
      const lines = rawInput.split("\n").filter(Boolean);
      if (lines.length < 2) { setError("Paste at least a header + 1 row"); return; }
      const headers = lines[0].split(",").map((h) => h.replace(/['"]/g, "").trim());
      const parsed: ImportRow[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(",").map((v) => v.replace(/['"]/g, "").trim());
        const row: Record<string, string> = {};
        headers.forEach((h, j) => { row[h] = vals[j] || ""; });
        parsed.push(row as never);
      }
      setRows(parsed);
      setMode("form");
    }
  }, [rawInput]);

  const pollStatus = useCallback(async (id: string) => {
    const res = await fetch(`http://localhost:4000/api/v1/batch-import/${id}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    });
    if (res.ok) {
      const data: ImportStatus = await res.json();
      setStatus(data);
      if (data.status === "COMPLETED" || data.status === "FAILED" || data.status === "PARTIAL") {
        if (pollRef.current) clearInterval(pollRef.current);
      }
    }
  }, []);

  const submitImport = useCallback(async () => {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("http://localhost:4000/api/v1/batch-import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ jobs: rows.filter((r) => r.title && r.description) }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Import failed");
      }
      const data: ImportStatus = await res.json();
      setImportId(data.id);
      setMode("progress");
      setStatus(data);
      pollRef.current = setInterval(() => pollStatus(data.id), 2000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }, [rows, pollStatus]);

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const barPercent = status
    ? Math.round(((status.successCount + status.failCount) / status.totalJobs) * 100)
    : 0;

  const isDone = status?.status === "COMPLETED" || status?.status === "FAILED" || status?.status === "PARTIAL";

  return (
    <div className="container-page py-12">
      <Link href="/post-job" className="inline-flex items-center gap-1 text-sm text-muted hover:text-brandGreen mb-6">
        <ArrowLeft className="h-4 w-4" /> Back to Post Job
      </Link>

      <h1 className="text-pageH1 mb-2">Bulk Import Jobs</h1>
      <p className="text-muted max-w-2xl mb-10">
        Import multiple job listings at once. Each row is processed as a background job via BullMQ — 
        no blocking, real-time progress tracking.
      </p>

      {mode === "progress" && status && (
        <div className="max-w-xl">
          <div className="bg-white border border-border rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">Import Progress</h3>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                status.status === "COMPLETED" ? "bg-success/10 text-success"
                : status.status === "PARTIAL" ? "bg-orangeAccent/10 text-orangeAccent"
                : status.status === "FAILED" ? "bg-redAccent/10 text-redAccent"
                : "bg-cyanAccent/10 text-cyanAccent"
              }`}>
                {status.status}
              </span>
            </div>

            <div className="w-full bg-pageBg rounded-full h-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isDone ? "bg-success" : "bg-brandGreen"
                }`}
                style={{ width: `${barPercent}%` }}
              />
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-muted">{barPercent}% complete</span>
              <span className="text-muted">{status.successCount + status.failCount} / {status.totalJobs}</span>
            </div>

            <div className="flex gap-6">
              <div className="flex items-center gap-2">
                {isDone ? <CheckCircle className="h-5 w-5 text-success" /> : <Loader2 className="h-5 w-5 text-brandGreen animate-spin" />}
                <span className="text-sm">{status.successCount} succeeded</span>
              </div>
              {status.failCount > 0 && (
                <div className="flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-redAccent" />
                  <span className="text-sm">{status.failCount} failed</span>
                </div>
              )}
            </div>

            {status.errors && status.errors.length > 0 && (
              <details className="text-sm">
                <summary className="cursor-pointer text-redAccent font-medium flex items-center gap-1">
                  <AlertTriangle className="h-4 w-4" /> {status.errors.length} error(s)
                </summary>
                <ul className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                  {status.errors.map((e, i) => (
                    <li key={i} className="text-muted">Row {e.row}: {e.message}</li>
                  ))}
                </ul>
              </details>
            )}

            {isDone && (
              <Link
                href="/jobs"
                className="inline-flex items-center gap-2 rounded-full bg-brandGreen px-6 py-2.5 text-sm font-semibold text-white hover:bg-darkGreen transition-colors"
              >
                View Jobs
              </Link>
            )}
          </div>
        </div>
      )}

      {mode !== "progress" && (
        <div className="flex gap-4 mb-8">
          <button
            onClick={() => { setMode("form"); setRows([]); }}
            className={`px-5 py-2 rounded-full text-sm font-medium transition-colors ${
              mode === "form" ? "bg-brandGreen text-white" : "bg-white border border-border text-ink hover:border-brandGreen"
            }`}
          >
            <Upload className="h-4 w-4 inline mr-1.5" /> Manual Entry
          </button>
          <button
            onClick={() => { setMode("paste"); setRows([]); setRawInput(""); }}
            className={`px-5 py-2 rounded-full text-sm font-medium transition-colors ${
              mode === "paste" ? "bg-brandGreen text-white" : "bg-white border border-border text-ink hover:border-brandGreen"
            }`}
          >
            <FileText className="h-4 w-4 inline mr-1.5" /> Paste CSV / JSON
          </button>
        </div>
      )}

      {mode === "paste" && (
        <div className="max-w-2xl space-y-4">
          <div className="bg-white border border-border rounded-xl p-5">
            <p className="text-sm font-medium mb-2">CSV format (header row required):</p>
            <pre className="text-xs bg-pageBg p-3 rounded-lg overflow-x-auto text-muted">{TEMPLATE_CSV}</pre>
          </div>
          <textarea
            className="w-full h-64 border border-border rounded-xl p-4 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brandGreen resize-y"
            placeholder="Paste CSV or JSON array of jobs here..."
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
          />
          <div className="flex gap-3">
            <button onClick={parsePasted} className="rounded-full bg-brandGreen px-6 py-2.5 text-sm font-semibold text-white hover:bg-darkGreen transition-colors">
              Parse & Review
            </button>
            <button onClick={() => setRows([])} className="rounded-full border border-border px-6 py-2.5 text-sm font-medium text-ink hover:border-brandGreen transition-colors">
              Clear
            </button>
          </div>
        </div>
      )}

      {mode === "form" && rows.length > 0 && (
        <div className="space-y-6">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-white border-b border-border">
                  <th className="text-left p-3 font-semibold text-ink">#</th>
                  <th className="text-left p-3 font-semibold text-ink">Title *</th>
                  <th className="text-left p-3 font-semibold text-ink">Description *</th>
                  <th className="text-left p-3 font-semibold text-ink">Location</th>
                  <th className="text-left p-3 font-semibold text-ink">Type</th>
                  <th className="text-left p-3 font-semibold text-ink">Salary Min</th>
                  <th className="text-left p-3 font-semibold text-ink">Salary Max</th>
                  <th className="text-left p-3 font-semibold text-ink"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i} className="bg-white border-b border-border">
                    <td className="p-2 text-muted text-xs">{i + 1}</td>
                    <td className="p-2">
                      <input
                        className="w-40 border border-border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brandGreen"
                        placeholder="Senior Dev..."
                        value={row.title}
                        onChange={(e) => updateRow(i, "title", e.target.value)}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        className="w-56 border border-border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brandGreen"
                        placeholder="Job description..."
                        value={row.description}
                        onChange={(e) => updateRow(i, "description", e.target.value)}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        className="w-28 border border-border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brandGreen"
                        value={row.location || ""}
                        onChange={(e) => updateRow(i, "location", e.target.value)}
                      />
                    </td>
                    <td className="p-2">
                      <select
                        className="w-28 border border-border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brandGreen"
                        value={row.type || "FULL_TIME"}
                        onChange={(e) => updateRow(i, "type", e.target.value)}
                      >
                        {JOB_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        className="w-20 border border-border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brandGreen"
                        placeholder="50000"
                        value={row.salaryMin || ""}
                        onChange={(e) => updateRow(i, "salaryMin", e.target.value)}
                      />
                    </td>
                    <td className="p-2">
                      <input
                        className="w-20 border border-border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brandGreen"
                        placeholder="120000"
                        value={row.salaryMax || ""}
                        onChange={(e) => updateRow(i, "salaryMax", e.target.value)}
                      />
                    </td>
                    <td className="p-2">
                      <button
                        onClick={() => removeRow(i)}
                        className="text-redAccent hover:text-redAccent/70 text-xs font-medium"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex gap-3 items-center">
            <button
              onClick={addRow}
              className="rounded-full border border-brandGreen text-brandGreen px-5 py-2 text-sm font-medium hover:bg-brandGreen/5 transition-colors"
            >
              + Add Row
            </button>
            <button
              onClick={submitImport}
              disabled={submitting || rows.filter((r) => r.title && r.description).length === 0}
              className="rounded-full bg-brandGreen px-6 py-2.5 text-sm font-semibold text-white hover:bg-darkGreen transition-colors disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {submitting ? "Submitting..." : `Import ${rows.filter((r) => r.title && r.description).length} Jobs`}
            </button>
          </div>
        </div>
      )}

      {mode === "form" && rows.length === 0 && (
        <div className="bg-white border border-border rounded-xl p-12 text-center">
          <Upload className="h-12 w-12 mx-auto text-muted/50 mb-4" />
          <p className="text-lg font-medium text-ink mb-2">No jobs added yet</p>
          <p className="text-muted text-sm mb-6">Start by adding a row or pasting data from CSV/JSON</p>
          <button
            onClick={addRow}
            className="rounded-full bg-brandGreen px-6 py-2.5 text-sm font-semibold text-white hover:bg-darkGreen transition-colors"
          >
            + Add First Job
          </button>
        </div>
      )}

      {error && (
        <div className="mt-6 bg-redAccent/5 border border-redAccent/20 rounded-xl p-4 text-sm text-redAccent">
          {error}
        </div>
      )}
    </div>
  );
}
