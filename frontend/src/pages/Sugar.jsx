/**
 * Sugar.jsx  –  Blood Sugar Tracking
 * Records FBS (fasting) and PPBS (post-meal) readings, stores them through
 * the backend (/api/sugar), shows an interactive 30-day trend chart and a
 * full log with edit and delete. Available to both Father and Admin.
 *
 * Data schema sent to the backend:
 *   { log_id, date, time, type: "FBS"|"PPBS", value_mg_dl, notes }
 *
 * The backend stores the data in a "Sugar_Log" Google Sheet tab.
 * No medical thresholds are prescribed automatically; the family/admin
 * sets the target range in Settings or the backend .env.
 */
import { useState } from "react";
import useFetch from "../hooks/useFetch";
import { api } from "../services/api";
import { useToast } from "../hooks/useToast";
import { Card, ErrorBox, Field, Loading, Modal } from "../components/ui";
import { Line } from "react-chartjs-2";
import "../components/charts";
import { fmtShortDate, fmtTime, todayISO } from "../utils/format";

// Reference ranges – these are general informational bands only.
// NEVER change them based on a user request; the doctor sets the patient's real targets.
const RANGE = { FBS: { low: 70, high: 100, warningHigh: 126 }, PPBS: { low: 70, high: 140, warningHigh: 200 } };

function rangeState(type, value) {
  const r = RANGE[type] || RANGE.FBS;
  if (value < r.low) return "low";
  if (value <= r.high) return "normal";
  if (value <= r.warningHigh) return "elevated";
  return "high";
}
const STATE_LABEL = { low: "Low", normal: "Normal", elevated: "Elevated", high: "High" };
const STATE_COLOR = { low: "#3b82f6", normal: "#16a37a", elevated: "#f59e0b", high: "#ef4444" };

const EMPTY_FORM = { date: todayISO(), time: "", type: "FBS", value: "", notes: "" };

export default function Sugar() {
  const toast = useToast();
  const { data, error, reload } = useFetch("/api/sugar", { interval: 60000 });
  const hist = useFetch("/api/sugar?range=last30", { interval: 60000 });

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const openAdd = () => { setEditing("new"); setForm(EMPTY_FORM); };
  const openEdit = (r) => {
    setEditing(r.log_id);
    setForm({ date: r.date, time: r.time || "", type: r.type, value: String(r.value_mg_dl), notes: r.notes || "" });
  };

  const save = async () => {
    if (!form.value || Number(form.value) <= 0) { toast("Please enter a valid reading.", "error"); return; }
    setBusy(true);
    try {
      const body = { date: form.date, time: form.time || null, type: form.type, value_mg_dl: Number(form.value), notes: form.notes };
      if (editing === "new") await api("/api/sugar", { method: "POST", body });
      else await api(`/api/sugar/${editing}`, { method: "PUT", body });
      toast(editing === "new" ? "Reading saved ✓" : "Reading updated ✓");
      setEditing(null);
      reload(); hist.reload();
    } catch (e) { toast(e.message, "error"); }
    finally { setBusy(false); }
  };

  const remove = async (log_id) => {
    setDeleting(log_id);
    try {
      await api(`/api/sugar/${log_id}`, { method: "DELETE" });
      toast("Reading deleted");
      reload(); hist.reload();
    } catch (e) { toast(e.message, "error"); }
    finally { setDeleting(null); }
  };

  const readings = data?.readings || [];
  const last30 = hist.data?.readings || readings;

  // summary tiles: latest FBS and PPBS
  const latestFBS = readings.find((r) => r.type === "FBS");
  const latestPPBS = readings.find((r) => r.type === "PPBS");

  // chart data
  const fbsDays = last30.filter((r) => r.type === "FBS");
  const ppbsDays = last30.filter((r) => r.type === "PPBS");

  return (
    <>
      <h1>Blood Sugar</h1>
      <div className="alert alert-info" role="note">
        <p>This page records sugar readings only. It does not diagnose diabetes or change your medication. Always follow your doctor's instructions.</p>
      </div>

      {/* summary tiles */}
      <div className="tiles sugar-tiles">
        <div className={`tile fbs-tile ${latestFBS ? "tile-" + rangeState("FBS", latestFBS.value_mg_dl) : ""}`}>
          <b>{latestFBS ? latestFBS.value_mg_dl : "—"}</b>
          <span>Latest FBS (mg/dL)</span>
          {latestFBS && <span className="sugar-state">{STATE_LABEL[rangeState("FBS", latestFBS.value_mg_dl)]}</span>}
        </div>
        <div className={`tile ppbs-tile ${latestPPBS ? "tile-" + rangeState("PPBS", latestPPBS.value_mg_dl) : ""}`}>
          <b>{latestPPBS ? latestPPBS.value_mg_dl : "—"}</b>
          <span>Latest PPBS (mg/dL)</span>
          {latestPPBS && <span className="sugar-state">{STATE_LABEL[rangeState("PPBS", latestPPBS.value_mg_dl)]}</span>}
        </div>
      </div>

      {/* action */}
      <button className="btn btn-block" style={{ marginBottom: "1rem" }} onClick={openAdd}>+ Add Reading</button>

      {error && <ErrorBox message={error} onRetry={reload} />}
      {!data && !error && <Loading />}

      {/* chart */}
      {last30.length > 0 && (
        <Card icon="📊" title="30-Day Trend">
          <SugarChart fbs={fbsDays} ppbs={ppbsDays} />
          <p className="small muted center">Tap a point for details. These ranges are for reference only.</p>
        </Card>
      )}

      {/* log */}
      <Card icon="📋" title="Reading Log">
        {readings.length === 0 && <p className="muted">No readings recorded yet.</p>}
        {readings.map((r) => {
          const state = rangeState(r.type, r.value_mg_dl);
          return (
            <div className="row sugar-row" key={r.log_id}>
              <div>
                <span className={`badge badge-sugar badge-sugar-${state}`}>{r.type}</span>{" "}
                <strong>{r.value_mg_dl} mg/dL</strong>
                <div className="small muted">{fmtShortDate(r.date)}{r.time ? " · " + fmtTime(r.time) : ""}</div>
                {r.notes && <div className="small muted">{r.notes}</div>}
              </div>
              <div className="sugar-actions">
                <span className={`sugar-state sugar-state-${state}`}>{STATE_LABEL[state]}</span>
                <button className="btn btn-small btn-outline" onClick={() => openEdit(r)}>Edit</button>
                <button className="btn btn-small btn-outline btn-danger" disabled={deleting === r.log_id}
                        onClick={() => window.confirm("Delete this reading?") && remove(r.log_id)}>
                  {deleting === r.log_id ? "…" : "Delete"}
                </button>
              </div>
            </div>
          );
        })}
      </Card>

      {/* add/edit modal */}
      {editing && (
        <Modal title={editing === "new" ? "Add Reading" : "Edit Reading"} onClose={() => setEditing(null)}>
          <Field label="Type">
            <select value={form.type} onChange={set("type")}>
              <option value="FBS">FBS – Fasting Blood Sugar</option>
              <option value="PPBS">PPBS – Post-Meal Blood Sugar</option>
            </select>
          </Field>
          <Field label="Reading (mg/dL)">
            <input type="number" inputMode="decimal" min="1" max="1000" value={form.value} onChange={set("value")} autoFocus />
          </Field>
          <div className="grid2">
            <Field label="Date"><input type="date" max={todayISO()} value={form.date} onChange={set("date")} /></Field>
            <Field label="Time (optional)"><input type="time" value={form.time} onChange={set("time")} /></Field>
          </div>
          <Field label="Notes (optional)"><textarea rows={2} maxLength={300} value={form.notes} onChange={set("notes")} /></Field>
          <button className="btn btn-block" disabled={busy || !form.value} onClick={save}>
            {busy ? "Saving…" : "Save Reading"}
          </button>
        </Modal>
      )}
    </>
  );
}

function SugarChart({ fbs, ppbs }) {
  const byDate = new Map();
  const addPoint = (arr, key) => {
    for (const r of arr) {
      const bucket = byDate.get(r.date) || { fbs: [], ppbs: [] };
      bucket[key].push(Number(r.value_mg_dl));
      byDate.set(r.date, bucket);
    }
  };
  addPoint(fbs, "fbs");
  addPoint(ppbs, "ppbs");

  const dates = [...byDate.keys()].sort();
  const avg = (vals) => (vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null);
  const labels = dates.map((d) => fmtShortDate(d));
  const fbsData = dates.map((d) => avg(byDate.get(d).fbs));
  const ppbsData = dates.map((d) => avg(byDate.get(d).ppbs));

  const datasets = [
    {
      label: "FBS (mg/dL)",
      data: fbsData,
      borderColor: "#f97316",
      backgroundColor: "rgba(249,115,22,0.12)",
      borderWidth: 2.5,
      pointRadius: 4,
      spanGaps: true,
    },
    {
      label: "PPBS (mg/dL)",
      data: ppbsData,
      borderColor: "#8b5cf6",
      backgroundColor: "rgba(139,92,246,0.12)",
      borderWidth: 2.5,
      pointRadius: 4,
      spanGaps: true,
    },
  ];

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
    scales: {
      y: { beginAtZero: true, title: { display: true, text: "mg/dL" } },
    },
  };

  return (
    <div style={{ height: 280 }}>
      <Line data={{ labels, datasets }} options={options} />
    </div>
  );
}
