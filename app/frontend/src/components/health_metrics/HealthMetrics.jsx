import { useMemo, useState } from "react";
import { ResponsiveContainer } from 'recharts';
import './HealthMetrics.css';

// We've broken these into individual components for maximum customizability
import MilesPlot from "./plots/Miles.jsx";
import WeightPlot from "./plots/Weight.jsx";
import WorkoutsPlot from "./plots/Workouts.jsx";
import IntensityPlot from "./plots/Intensity.jsx";
import RunningEfficiencyPlot from "./plots/RunningEfficiency.jsx";
import GoodDaysPlot from "./plots/GoodDays.jsx";

import useApiData from "../../useApiData.js";

// This array informs our dropdown (that builds the plot)
const METRICS = [
    { key: 'total_miles_run', plot_component: MilesPlot, label: 'Miles Run' },
    { key: 'avg_weight_lb', plot_component: WeightPlot, label: 'Weight' },
    { key: 'workouts', plot_component: WorkoutsPlot, label: 'Workouts', endpoint: '/api/workout-stats?daily={daily}' },
    { key: 'intensity', plot_component: IntensityPlot, label: 'Workout Intensity' },
    // Always uses daily data (it rolls up to weeks itself), and sizes its own two charts
    { key: 'running_efficiency', plot_component: RunningEfficiencyPlot, label: 'Running Efficiency', endpoint: '/api/daily-stats', managesOwnSize: true },
    { key: 'good_days', plot_component: GoodDaysPlot, label: 'Good Days', endpoint: '/api/daily-stats', managesOwnSize: true, hideDailyToggle: true },
];

// The API returns dates in RFC format like "Mon, 05 Jan 2026 00:00:00 GMT"
// Use UTC to avoid timezone conversion
function formatDate(value) {
    const date = new Date(value);
    if (isNaN(date.getTime())) return value;

    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function formatRow(row) {
    // Daily workouts are keyed on target_date, and monthly workouts have no date at all
    const date = row.start_date ?? row.target_date;
    return date ? { ...row, start_date: formatDate(date) } : row;
}

// Metrics use their own endpoint if they have one, otherwise
// the daily or weekly stats depending on the toggle
function getEndpoint(metric, dailyStats, year) {
    const endpoint = metric.endpoint?.replace('{daily}', dailyStats) ??
        (dailyStats ? '/api/daily-stats' : '/api/weekly-stats');

    return `${endpoint}${endpoint.includes('?') ? '&' : '?'}year=${year}`;
}

function MetricPlot({ metric, dailyStats, year }) {
    const { data, error, loading, retry } = useApiData(getEndpoint(metric, dailyStats, year));
    const rows = useMemo(() => (data ?? []).map(formatRow), [data]);

    if (loading) return <div className="health-metrics-message">Loading...</div>;
    if (error) {
        return (
            <div className="health-metrics-message">
                <p>Error: {error}</p>
                <button onClick={retry}>Try again</button>
            </div>
        );
    }
    if (rows.length === 0) return <div className="health-metrics-message">No data for {year} yet</div>;

    const PlotComponent = metric.plot_component;
    const plot = <PlotComponent data={rows} isDaily={dailyStats} />;

    return metric.managesOwnSize ? plot : (
        <ResponsiveContainer width="100%" height="100%">
            {plot}
        </ResponsiveContainer>
    );
}

function HealthMetrics({ year }) {
    const [selectedMetric, setSelectedMetric] = useState('total_miles_run');
    const [dailyStats, setDailyStats] = useState(false);

    // This is the value that's currently selected from the dropdown
    const currentMetric = METRICS.find(m => m.key === selectedMetric);

    return (
        <div className="health-metrics-container">
            <div className="health-metrics-controls">
                <label htmlFor="metric-select">Metric:</label>
                <select
                    id="metric-select"
                    value={selectedMetric}
                    onChange={(e) => setSelectedMetric(e.target.value)}
                    className="health-metrics-select"
                >
                    {METRICS.map(metric => (
                        <option key={metric.key} value={metric.key}>
                            {metric.label}
                        </option>
                    ))}
                </select>
            </div>
            <div className="health-metrics-chart-wrapper">
                <MetricPlot metric={currentMetric} dailyStats={dailyStats} year={year} />
            </div>
            {!currentMetric.hideDailyToggle && (
                <div className="health-metrics-toggle">
                    <label htmlFor="daily-toggle">Daily Stats:</label>
                    <input
                        type="checkbox"
                        id="daily-toggle"
                        checked={dailyStats}
                        onChange={(e) => setDailyStats(e.target.checked)}
                    />
                </div>
            )}
        </div>
    );
}

export default HealthMetrics;
