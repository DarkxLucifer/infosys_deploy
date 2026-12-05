import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { FileText, Download, RefreshCw, Plus, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { formatISTDateTime } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";

interface ReportRecord {
  id: string;
  inspectionId: string;
  assetId: string;
  assetName: string;
  version: number;
  fileFormat: string;
  checksum?: string;
  generatedBy: string;
  inspectionStatus: string;
  createdAt?: string;
  downloadUrl: string;
}

interface EligibleInspection {
  id: string;
  assetId: string;
  assetName: string;
  status: string;
  inspectionDate?: string;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [eligibleInspections, setEligibleInspections] = useState<EligibleInspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInspectionId, setSelectedInspectionId] = useState<string>("");
  const [selectedFormat, setSelectedFormat] = useState<string>("pdf");
  const [generating, setGenerating] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAllReports();
      setReports(Array.isArray(res.reports) ? res.reports : []);
      const eligible = Array.isArray(res.eligibleInspections) ? res.eligibleInspections : [];
      setEligibleInspections(eligible);
      if (eligible.length > 0 && !selectedInspectionId) {
        setSelectedInspectionId(eligible[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load engineering reports");
    } finally {
      setLoading(false);
    }
  }, [selectedInspectionId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleGenerate = async () => {
    if (!selectedInspectionId) {
      toast.error("Select a signed-off inspection first.");
      return;
    }
    setGenerating(true);
    try {
      await api.generateReports(selectedInspectionId, selectedFormat);
      toast.success(`Generated ${selectedFormat.toUpperCase()} report for inspection ${selectedInspectionId}`);
      await loadReports();
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate report");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (inspectionId: string, format: string) => {
    try {
      const fmt = (format || "pdf").toLowerCase() as "pdf" | "csv" | "xlsx" | "json";
      const blob = await api.downloadInspectionReport(inspectionId, fmt);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `infrascan-report-${inspectionId}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err?.message || "Failed to download report");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Engineering &amp; Management Reports</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Generate, audit, and download certified PDF, CSV, XLSX, and JSON reports for reviewed inspections.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={loadReports} disabled={loading}>
          <RefreshCw className={`size-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Generate Report Panel (Real signed-off inspections only) */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">Generate Certified Report</h2>
        </div>

        {eligibleInspections.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
            No engineer-reviewed inspections are available yet. An inspection must be signed off in the{" "}
            <Link to="/app/review" className="text-primary font-semibold hover:underline">
              Review Queue
            </Link>{" "}
            before an official report can be generated.
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Reviewed Inspection</label>
              <select
                value={selectedInspectionId}
                onChange={(e) => setSelectedInspectionId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground"
              >
                {eligibleInspections.map((insp) => (
                  <option key={insp.id} value={insp.id}>
                    {insp.id} — {insp.assetId} ({insp.assetName}) [{insp.status}]
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-40 space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Format</label>
              <select
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-xs text-foreground"
              >
                <option value="pdf">PDF Document</option>
                <option value="csv">CSV Data</option>
                <option value="xlsx">Excel (XLSX)</option>
                <option value="json">JSON Payload</option>
                <option value="all">All Formats</option>
              </select>
            </div>
            <Button type="button" onClick={handleGenerate} disabled={generating} className="h-10">
              {generating ? <Loader2 className="size-4 mr-1.5 animate-spin" /> : <Plus className="size-4 mr-1.5" />}
              Generate Report
            </Button>
          </div>
        )}
      </div>

      {/* Generated Reports Table */}
      <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-foreground">Issued &amp; Archived Reports</h2>
            <p className="text-xs text-muted-foreground">Real database records with SHA-256 integrity checksums</p>
          </div>
          <span className="text-xs font-mono text-muted-foreground">{reports.length} report(s)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/70 text-foreground border-b border-border">
              <tr>
                <th className="py-3 px-4 font-semibold">Inspection / Asset</th>
                <th className="py-3 px-4 font-semibold">Format</th>
                <th className="py-3 px-4 font-semibold">Version</th>
                <th className="py-3 px-4 font-semibold">Generated By</th>
                <th className="py-3 px-4 font-semibold">Created</th>
                <th className="py-3 px-4 font-semibold text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    Loading certified reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground">
                    No generated reports yet.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                    <td className="py-3 px-4">
                      <Link to={`/app/inspections/${r.inspectionId}`} className="font-semibold text-primary hover:underline">
                        {r.inspectionId}
                      </Link>
                      <div className="text-[11px] text-muted-foreground">
                        {r.assetId} · {r.assetName}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary text-primary font-mono uppercase text-[10px] font-bold">
                        <FileText className="size-3" />
                        {r.fileFormat}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono">v{r.version}</td>
                    <td className="py-3 px-4 text-foreground">{r.generatedBy}</td>
                    <td className="py-3 px-4 font-mono text-muted-foreground text-[11px]">
                      {r.createdAt ? formatISTDateTime(r.createdAt) : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownload(r.inspectionId, r.fileFormat)}
                        className="h-8 text-xs"
                      >
                        <Download className="size-3.5 mr-1" />
                        Download
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
