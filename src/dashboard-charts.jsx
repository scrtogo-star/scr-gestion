import React from "react";
import { createRoot } from "react-dom/client";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

const COLORS = ["#B71C1C", "#2563EB", "#16A34A", "#F59E0B", "#64748B"];

function EmptyState({ label }) {
  return <div className="chart-empty-state">{label}</div>;
}

function LoadingState() {
  return <div className="chart-empty-state">Chargement des données...</div>;
}

function ErrorState({ message }) {
  return <div className="chart-empty-state error">{message || "Erreur de chargement du graphique."}</div>;
}

function DonutCenter({ total }) {
  return (
    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
      <tspan x="50%" dy="-0.2em" className="donut-total">{total}</tspan>
      <tspan x="50%" dy="1.45em" className="donut-label">Total</tspan>
    </text>
  );
}

function EquipmentDistribution({ data = [] }) {
  const total = data.reduce((sum, item) => sum + Number(item.value || 0), 0);
  if (!data.length || !total) return <EmptyState label="Aucun équipement pour ce filtre." />;
  const rows = data.map((item) => ({
    ...item,
    percent: Math.round((Number(item.value || 0) / total) * 100)
  }));
  return (
    <div className="donut-layout">
      <div className="donut-chart-box">
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="86%"
              paddingAngle={2}
              stroke="#ffffff"
              strokeWidth={3}
              isAnimationActive={false}
            >
              {rows.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}
            </Pie>
            <DonutCenter total={total} />
            <Tooltip formatter={(value, name) => [`${value} équipement(s)`, name]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="donut-legend">
        {rows.map((item, index) => (
          <div className="donut-legend-row" key={item.name}>
            <span className="legend-dot" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
            <span className="legend-name">{item.name}</span>
            <strong>{item.value}</strong>
            <em>{item.percent}%</em>
          </div>
        ))}
      </div>
    </div>
  );
}

function InterventionTrend({ data = [] }) {
  const hasData = data.some((item) => Number(item.value || 0) > 0);
  if (!data.length || !hasData) return <EmptyState label="Aucune intervention pour ce mois." />;
  return (
    <ResponsiveContainer width="100%" height={292}>
      <AreaChart data={data} margin={{ top: 14, right: 14, bottom: 4, left: -18 }}>
        <defs>
          <linearGradient id="scrInterventionsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#B71C1C" stopOpacity={0.18} />
            <stop offset="95%" stopColor="#B71C1C" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#E5E7EB" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
        <Tooltip
          cursor={{ stroke: "#CBD5E1", strokeWidth: 1 }}
          formatter={(value) => [`${value} intervention(s)`, "Interventions"]}
          labelFormatter={(label) => `Période : ${label}`}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke="#B71C1C"
          strokeWidth={2.4}
          fill="url(#scrInterventionsFill)"
          activeDot={{ r: 5, stroke: "#ffffff", strokeWidth: 2 }}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function DashboardCharts({ payload }) {
  if (!payload) return <LoadingState />;
  if (payload.error) return <ErrorState message={payload.error} />;
  return (
    <div className="dashboard-recharts-grid">
      <article className="panel dashboard-rechart-card">
        <div className="chart-card-head">
          <div>
            <strong>Répartition des équipements</strong>
            <span>{payload.equipmentFilterLabel || "Tous les sites"}</span>
          </div>
          <select data-chart-filter="equipment" defaultValue={payload.equipmentFilter || "all"}>
            {(payload.equipmentFilterOptions || []).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <EquipmentDistribution data={payload.equipmentDistribution || []} />
      </article>
      <article className="panel dashboard-rechart-card">
        <div className="chart-card-head">
          <div>
            <strong>Interventions du mois</strong>
            <span>{payload.interventionMonthLabel || ""}</span>
          </div>
          <select data-chart-filter="month" defaultValue={payload.monthFilter || ""}>
            {(payload.monthOptions || []).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <InterventionTrend data={payload.interventionSeries || []} />
      </article>
    </div>
  );
}

function renderDashboardCharts(selector, payload) {
  const element = typeof selector === "string" ? document.querySelector(selector) : selector;
  if (!element) return;
  if (element.__scrChartsRoot) {
    element.__scrChartsRoot.render(<DashboardCharts payload={payload} />);
    return;
  }
  element.__scrChartsRoot = createRoot(element);
  element.__scrChartsRoot.render(<DashboardCharts payload={payload} />);
}

window.SCRDashboardCharts = { renderDashboardCharts };
