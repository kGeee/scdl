"use client";

import { useCallback, useEffect, useState } from "react";
import DownloadForm from "./DownloadForm";
import JobItem from "./JobItem";
import type { JobDTO } from "@/lib/types";

export default function JobList() {
  const [jobs, setJobs] = useState<JobDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/jobs", { cache: "no-store" });
    const data = await res.json();
    setJobs(data.jobs);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, [refresh]);

  return (
    <div className="space-y-6">
      <DownloadForm onCreated={refresh} />

      <div className="flex items-center justify-between">
        <h2 className="text-sm uppercase tracking-wider text-neutral-500">
          Jobs ({jobs.length})
        </h2>
        <button
          onClick={refresh}
          className="text-xs px-2 py-1 rounded border border-neutral-800 hover:bg-neutral-800"
        >
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="text-sm text-neutral-500">Loading…</div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-neutral-800 p-8 text-center text-sm text-neutral-500">
          No downloads yet. Paste a URL above to start.
        </div>
      ) : (
        <div className="space-y-2">
          {jobs.map((j) => (
            <JobItem key={j.id} initial={j} onChange={refresh} />
          ))}
        </div>
      )}
    </div>
  );
}
