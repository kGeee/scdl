import JobList from "./_components/JobList";
import HealthBar from "./_components/HealthBar";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Downloads</h1>
        <p className="text-sm text-neutral-400 mt-1">
          Local webapp wrapping sldl, yt-dlp and ffmpeg. Files land in your configured download
          directory.
        </p>
      </div>
      <HealthBar />
      <JobList />
    </div>
  );
}
