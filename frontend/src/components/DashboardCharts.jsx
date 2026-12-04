import { useState } from "react";
import useFetch from "../hooks/useFetch";
import { Card, ErrorBox } from "./ui";
import Icon from "./Icon";
import LazyWhenVisible from "./LazyWhenVisible";
import {
  BloodSugarChart,
  MedicineChart,
  OverallHealthChart,
  StockChart,
  TodayProgressChart,
  WalkingChart,
  WaterChart,
} from "./charts";

// Tabs shown for both roles (no Breathe / Respirometer)
const TABS = [
  ["medicine", "pill",        "Pills"],
  ["water",    "droplet",     "Water"],
  ["walking",  "footprints",  "Walk"],
  ["sugar",    "target",      "Sugar"],
  ["overall",  "bar-chart",   "Overall"],
];

const RANGES = [
  ["today",  "Daily"],
  ["last7",  "7 Days"],
  ["last30", "Monthly"],
];

export default function DashboardCharts({ today, isAdmin }) {
  const [metric, setMetric] = useState("medicine");
  const [range,  setRange]  = useState("last7");

  const hist      = useFetch(`/api/history?range=${range}`, { interval: 60000 });
  const settings  = useFetch("/api/settings").data;
  const inventory = useFetch("/api/inventory", { enabled: isAdmin, interval: 60000 });

  // Admin gets an extra Stock tab; everyone else sees the same tabs
  const tabs = isAdmin ? [...TABS, ["stock", "package", "Stock"]] : TABS;
  const h    = hist.data;

  let chart = <p className="center muted">Loading chart…</p>;
  if (metric === "stock") {
    chart = <StockChart items={inventory.data?.items || []} />;
  } else if (h) {
    if (metric === "medicine") chart = <MedicineChart   days={h.medicine.days} />;
    if (metric === "water")    chart = <WaterChart      days={h.water.days}    target={settings?.water_target_ml} />;
    if (metric === "walking")  chart = <WalkingChart    days={h.walking.days} />;
    if (metric === "sugar")    chart = <BloodSugarChart days={h.blood_sugar?.days || []} logs={h.blood_sugar?.logs || []} />;
    if (metric === "overall")  chart = (
      <OverallHealthChart
        medicineSummary={h.medicine?.summary}
        waterSummary={{ total_ml: h.water?.total_ml, target: (settings?.water_target_ml || 2500) * (h.days_in_range || 1) }}
        walkingSummary={{ total_minutes: h.walking?.total_minutes, target: (settings?.walking_target_minutes || 30) * (h.days_in_range || 1) }}
      />
    );
  }

  return (
    <Card icon="📊" title="Interactive Healthcare Analytics">
      {/* Today's progress bar chart */}
      <h3 className="dash-heading">Today's Routine Progress</h3>
      <LazyWhenVisible minHeight={180}>
        <TodayProgressChart
          medicines={{ taken: today.medicines.taken, total: today.medicines.total }}
          water={{ ml: today.water.total_ml, target: today.water.target_ml }}
          walking={{ minutes: today.walking.total_minutes, target: today.walking.target_minutes }}
        />
      </LazyWhenVisible>

      {/* Trend Analysis */}
      <h3 className="dash-heading" style={{ marginTop: "1.2rem" }}>Trend Analysis</h3>

      {/* Metric tabs */}
      <div className="tabs" role="tablist" aria-label="Choose a metric" style={{ marginTop: ".5rem" }}>
        {tabs.map(([key, icon, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={metric === key}
            className={`tab ${metric === key ? "active" : ""}`}
            onClick={() => setMetric(key)}
          >
            <Icon name={icon} size={17} /> {label}
          </button>
        ))}
      </div>

      {/* Date range tabs – not shown for stock */}
      {metric !== "stock" && (
        <div className="tabs" role="tablist" aria-label="Date range">
          {RANGES.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={range === key}
              className={`tab ${range === key ? "active" : ""}`}
              onClick={() => setRange(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {hist.error && metric !== "stock" && (
        <ErrorBox message={hist.error} onRetry={hist.reload} />
      )}

      <LazyWhenVisible minHeight={280}>{chart}</LazyWhenVisible>

      <p className="small muted center" style={{ marginTop: ".6rem" }}>
        Live interactive charts · updates automatically when records are saved
      </p>
    </Card>
  );
}
