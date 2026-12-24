import { useState } from "react";
import "./StatsTable.css";
import useApiData from "../../useApiData.js";

const formatDecimal = (value) => value.toFixed(1);
const formatWhole = (value) => Math.round(value).toLocaleString('en-US');
const formatPercent = (value) => `${Math.round(value)}%`;

// 605 -> "10:05"
const formatPace = (seconds) => {
    const total = Math.round(seconds);
    return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
};

// Each tab shows its own columns from the same monthly data. Greener cells are healthier:
// higher values by default, or lower ones for columns marked lowerIsBetter
const TABS = [
    {
        key: 'health',
        label: 'Health',
        columns: [
            { key: 'min_weight_lb', label: 'Min Weight (lb)', format: formatDecimal, lowerIsBetter: true },
            { key: 'max_weight_lb', label: 'Max Weight (lb)', format: formatDecimal, lowerIsBetter: true },
            { key: 'avg_weight_lb', label: 'Avg Weight (lb)', format: formatDecimal, lowerIsBetter: true },
            { key: 'avg_daily_protein', label: 'Avg Daily Protein (g)', format: formatWhole },
            { key: 'avg_step_count', label: 'Avg Daily Steps', format: formatWhole },
            { key: 'pct_good_days', label: '% Good Days', format: formatPercent },
        ],
    },
    {
        key: 'exercise',
        label: 'Exercise',
        columns: [
            // Running
            { key: 'pct_weeks_running_goal_met', label: '% Running Goal Met', format: formatPercent },
            { key: 'running_workouts', label: 'Runs', format: formatWhole },
            { key: 'total_miles_run', label: 'Miles Run', format: (value) => value.toFixed(2) },
            { key: 'avg_mile_seconds', label: 'Avg Mile', format: formatPace, lowerIsBetter: true },
            { key: 'avg_run_intensity', label: 'Avg Run Intensity', format: formatWhole },
            // Strength
            { key: 'strength_workouts', label: 'Strength Sessions', format: formatWhole },
            { key: 'avg_strength_intensity', label: 'Avg Strength Intensity', format: formatWhole },
        ],
    },
];

function StatsTable({ year }) {
    const [selectedTab, setSelectedTab] = useState('health');
    const { data, error, loading } = useApiData(`/api/monthly-stats?year=${year}`);

    // Calculate min and max for each column
    const getColumnStats = (columnName) => {
        const values = data
            .map(row => row[columnName])
            .filter(val => val !== null && val !== undefined && !isNaN(Number(val)))
            .map(val => Number(val));

        if (values.length === 0) return { min: 0, max: 0 };

        return {
            min: Math.min(...values),
            max: Math.max(...values)
        };
    };

    // Helper function to determine cell color based on value within column range
    const getCellStyle = (value, { key, lowerIsBetter }) => {
        if (value === null || value === undefined || value === 'N/A') {
            return {};
        }

        const numValue = Number(value);
        if (isNaN(numValue)) {
            return {};
        }

        const { min, max } = getColumnStats(key);

        // If all values are the same, use a medium intensity
        if (min === max) {
            return {
                backgroundColor: 'rgba(34, 197, 94, 0.3)',
                color: 'rgba(255, 255, 255, 0.95)'
            };
        }

        // Normalize value between 0 and 1
        const position = (numValue - min) / (max - min);
        const normalized = lowerIsBetter ? 1 - position : position;

        // Map to green intensity (0.1 to 0.6 for background, lighter for lower values)
        const intensity = 0.1 + (normalized * 0.5);

        return {
            backgroundColor: `rgba(34, 197, 94, ${intensity})`,
            color: normalized > 0.5 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.87)'
        };
    };

    // Format month/year for display
    const formatMonth = (year, month) => {
        const date = new Date(year, month - 1);
        return date.toLocaleDateString('en-US', { month: 'long' });
    };

    if (loading) return <div className="stats-table-container">Loading stats...</div>;
    if (error) return <div className="stats-table-container">Error: {error}</div>;
    if (data.length === 0) return <div className="stats-table-container">No data available</div>;

    const { columns } = TABS.find(tab => tab.key === selectedTab);

    return (
        <div className="stats-table-container">
            <h3>Monthly Statistics</h3>
            <div className="stats-table-tabs">
                {TABS.map(tab => (
                    <button
                        key={tab.key}
                        type="button"
                        className="stats-table-tab"
                        aria-pressed={tab.key === selectedTab}
                        onClick={() => setSelectedTab(tab.key)}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
            <div className="stats-table-wrapper">
                <table className="stats-table">
                    <thead>
                        <tr>
                            <th>MONTH</th>
                            {columns.map(col => (
                                <th key={col.key}>{col.label.toUpperCase()}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((row, idx) => (
                            <tr key={idx}>
                                <td>{formatMonth(row.year, row.month).toUpperCase()}</td>
                                {columns.map(col => (
                                    <td key={col.key} style={getCellStyle(row[col.key], col)}>
                                        {row[col.key] == null ? 'N/A' : col.format(Number(row[col.key]))}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default StatsTable;
