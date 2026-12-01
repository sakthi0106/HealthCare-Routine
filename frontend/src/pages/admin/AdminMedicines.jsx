import { useState } from "react";
import useFetch from "../../hooks/useFetch";
import { api } from "../../services/api";
import { useToast } from "../../hooks/useToast";
import { Card, Check, ErrorBox, Field, Loading, Modal, TimeField } from "../../components/ui";
import { fmtDate, fmtTime, todayISO } from "../../utils/format";

// "Every 2 days · next 8 October 2026" - works out the next dose day from the start date
const toUTC = (iso) => { const [y, mo, d] = iso.split("-").map(Number); return Date.UTC(y, mo - 1, d); };
const fromUTC = (ms) => new Date(ms).toISOString().slice(0, 10);
function repeatText(m) {
  const n = m.interval_days || 1;
  if (n <= 1) return "Every day";
  if (!m.start_date) return `Every ${n} days`;
  const diff = Math.round((toUTC(todayISO()) - toUTC(m.start_date)) / 86400000);
  const wait = diff < 0 ? -diff : (n - (diff % n)) % n;
  return `Every ${n} days · ${wait === 0 ? "today" : "next " + fmtDate(fromUTC(toUTC(todayISO()) + wait * 86400000))}`;
}

const EMPTY = { medicine_name: "", generic_name: "", dosage: "", frequency: "", morning_time: "", afternoon_time: "",
  evening_time: "", night_time: "", daily_quantity: "", current_stock: "", reorder_level: "", start_date: "", end_date: "",
  active: true, notes: "", interval_days: 1 };
const NUMBERS = ["daily_quantity", "current_stock", "reorder_level"];

export default function AdminMedicines() {
  const toast = useToast();
  const { data, error, reload } = useFetch("/api/medicines");
  const [editing, setEditing] = useState(null); // null | "new" | medicine
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const openNew = () => { setForm(EMPTY); setEditing("new"); };
  const openEdit = (m) => { setForm({ ...EMPTY, ...m }); setEditing(m); };

  const save = async () => {
    const body = { ...form };
    NUMBERS.forEach((k) => (body[k] = body[k] === "" ? 0 : Number(body[k])));
    body.interval_days = Number(body.interval_days) || 1;
    if (body.interval_days > 1 && !body.start_date) {
      toast("Choose the start date: the first day this medicine is taken.", "error");
      return;
    }
    delete body.medicine_id; delete body.dose_quantity;
    setBusy(true);
    try {
      if (editing === "new") await api("/api/medicines", { method: "POST", body });
      else await api(`/api/medicines/${editing.medicine_id}`, { method: "PUT", body });
      toast("Medicine saved ✓");
      setEditing(null);
      reload();
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (m) => {
    if (!window.confirm(`Delete ${m.medicine_name}? Past records stay in the history. To just stop reminders, mark it inactive instead.`)) return;
    try {
      await api(`/api/medicines/${m.medicine_id}`, { method: "DELETE" });
      toast("Medicine deleted");
      reload();
    } catch (e) {
      toast(e.message, "error");
    }
  };

  const toggleActive = async (m) => {
    try {
      await api(`/api/medicines/${m.medicine_id}`, {
        method: "PUT",
        body: { active: !m.active },
      });
      toast(m.active ? `${m.medicine_name} disabled – no more reminders` : `${m.medicine_name} enabled ✓`);
      reload();
    } catch (e) {
      toast(e.message, "error");
    }
  };

  return (
    <>
      <h1>💊 Manage Medicines</h1>
      <div className="alert alert-info"><p>Enter exactly what the doctor prescribed. This app never suggests or changes doses.</p></div>
      <button className="btn btn-block" onClick={openNew}>+ Add medicine</button>
      <div style={{ height: "1rem" }} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data && data.medicines.length === 0 && <p className="muted center">No medicines yet.</p>}
      {data && data.medicines.map((m) => (
        <Card key={m.medicine_id} icon="💊" title={m.medicine_name}>
          <p className="muted">{m.medicine_id} {!m.active && <span className="badge badge-muted">Inactive</span>}</p>
          <div className="row"><span>Dosage</span><strong>{m.dosage || "—"}</strong></div>
          <div className="row"><span>Times</span><strong>{[["Morning", m.morning_time], ["Afternoon", m.afternoon_time], ["Evening", m.evening_time], ["Night", m.night_time]].filter(([, t]) => t).map(([n, t]) => `${n} ${fmtTime(t)}`).join(" · ") || "—"}</strong></div>
          <div className="row"><span>Per day</span><strong>{m.daily_quantity}</strong></div>
          <div className="row"><span>Repeats</span><strong>{repeatText(m)}</strong></div>
          <div className="row"><span>Stock / reorder at</span><strong>{m.current_stock} / {m.reorder_level}</strong></div>
          <div className="btn-row">
            <button
              className={`btn ${m.active ? "btn-outline" : "btn-ok"}`}
              onClick={() => toggleActive(m)}
              title={m.active ? "Disable this medicine (stop reminders)" : "Enable this medicine (resume reminders)"}
            >
              {m.active ? "⏸ Disable" : "▶ Enable"}
            </button>
            <button className="btn btn-outline" onClick={() => openEdit(m)}>Edit</button>
            <button className="btn btn-outline" onClick={() => remove(m)}>Delete</button>
          </div>
        </Card>
      ))}

      {editing && (
        <Modal title={editing === "new" ? "Add medicine" : "Edit medicine"} onClose={() => setEditing(null)}>
          <Field label="Medicine name *"><input type="text" value={form.medicine_name} onChange={set("medicine_name")} maxLength={100} /></Field>
          <Field label="Generic name (optional)"><input type="text" value={form.generic_name} onChange={set("generic_name")} /></Field>
          <Field label="Dosage description" hint='As written by the doctor, e.g. "1 tablet after food"'><input type="text" value={form.dosage} onChange={set("dosage")} /></Field>
          <Field label="Frequency" hint='For your reference, e.g. "Twice daily"'><input type="text" value={form.frequency} onChange={set("frequency")} /></Field>
          <fieldset className="fieldset">
            <legend>Reminder times (leave blank to skip)</legend>
            <p className="muted">Morning times are AM. Times before 12:00 in Afternoon, Evening, and Night are treated as PM (for example, 09:00 becomes 21:00).</p>
            <div className="grid2">
              <TimeField label="Morning" value={form.morning_time} onChange={(v) => setForm({ ...form, morning_time: v })} defaultPeriod="AM" />
              <TimeField label="Afternoon" value={form.afternoon_time} onChange={(v) => setForm({ ...form, afternoon_time: v })} defaultPeriod="PM" />
              <TimeField label="Evening" value={form.evening_time} onChange={(v) => setForm({ ...form, evening_time: v })} defaultPeriod="PM" />
              <TimeField label="Night" hint="Choose PM for night time" value={form.night_time} onChange={(v) => setForm({ ...form, night_time: v })} defaultPeriod="PM" />
            </div>
          </fieldset>
          <div className="grid2">
            <Field label="Tablets per day" hint="Used to count stock down"><input type="number" inputMode="decimal" min="0" step="0.5" value={form.daily_quantity} onChange={set("daily_quantity")} /></Field>
            <Field label="Current stock"><input type="number" inputMode="decimal" min="0" step="0.5" value={form.current_stock} onChange={set("current_stock")} /></Field>
            <Field label="Reorder level" hint="Warn at or below this"><input type="number" inputMode="decimal" min="0" value={form.reorder_level} onChange={set("reorder_level")} /></Field>
          </div>
          <Field label="How often is it taken?" hint='For alternate days choose "Every 2nd day", then set the Start date below to the first day it is taken.'>
            <select value={form.interval_days} onChange={set("interval_days")}>
              <option value={1}>Every day</option>
              <option value={2}>Every 2nd day (alternate days)</option>
              <option value={3}>Every 3rd day</option>
              <option value={4}>Every 4th day</option>
              <option value={5}>Every 5th day</option>
              <option value={6}>Every 6th day</option>
              <option value={7}>Once a week</option>
              <option value={10}>Every 10th day</option>
              <option value={14}>Every 2 weeks</option>
              <option value={30}>Every 30 days</option>
            </select>
          </Field>
          <div className="grid2">
            <Field label="Start date"><input type="date" value={form.start_date} onChange={set("start_date")} /></Field>
            <Field label="End date"><input type="date" value={form.end_date} onChange={set("end_date")} /></Field>
          </div>
          <Check label="Active (send reminders)" checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
          <Field label="Notes"><textarea value={form.notes} onChange={set("notes")} maxLength={500} /></Field>
          <button className="btn btn-block" disabled={busy || !form.medicine_name.trim()} onClick={save}>{busy ? "Saving…" : "Save"}</button>
        </Modal>
      )}
    </>
  );
}
