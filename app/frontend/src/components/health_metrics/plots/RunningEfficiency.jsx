import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import CustomTooltip from './CustomTooltip';

const PACE_COLOR = "#16a34a";
const HEART_RATE_COLOR = "#3b82f6";

// 605 -> "10:05"
const formatPace = (seconds) => {
    const total = Math.round(seconds);
    return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, '0')}`;
};

// "Jan 8, 2026" -> "Jan 5, 2026", the Monday of that week (matches the dbt weekly models)
const getWeekStart = (dateLabel) => {
    const date = new Date(`${dateLabel} UTC`);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

// Averages weighted by distance, so one long run counts for more than one short run
const weightedAverage = (runs, key) => {
    const valid = runs.filter(run => run[key] != null);
    const miles = valid.reduce((sum, run) => sum + run.distance_in_miles, 0);
    return miles > 0 ? valid.reduce((sum, run) => sum + run[key] * run.distance_in_miles, 0) / miles : null;
};

// Weekly rows are built from the daily ones: the weekly mart has no running heart rate
function buildChartData(data, isDaily) {
    const runsByPeriod = new Map();
    for (const row of data) {
        const runs = (row.daily_workouts ?? []).filter(
            w => w.workout_category === 'RUN' && w.pace_seconds > 0 && w.distance_in_miles > 0
        );
        if (runs.length === 0) continue;

        const period = isDaily ? row.start_date : getWeekStart(row.start_date);
        runsByPeriod.set(period, [...(runsByPeriod.get(period) ?? []), ...runs.map(run => ({
            ...run,
            // Total heartbeats spent per mile: lower means fitter at any pace
            beats_per_mile: run.average_heart_rate == null ? null : run.average_heart_rate * run.pace_seconds / 60,
        }))]);
    }

    return [...runsByPeriod].map(([start_date, runs]) => ({
        start_date,
        run_count: runs.length,
        miles: runs.reduce((sum, run) => sum + run.distance_in_miles, 0),
        pace: weightedAverage(runs, 'pace_seconds'),
        heart_rate: weightedAverage(runs, 'average_heart_rate'),
        beats_per_mile: weightedAverage(runs, 'beats_per_mile'),
    }));
}

const heartRateSeries = {
    label: "Avg Heart Rate",
    accessor: (d) => d.heart_rate && `${Math.round(d.heart_rate)} bpm`,
    color: HEART_RATE_COLOR
};

// Both tooltips show at once, so the full breakdown only goes on the pace chart
const paceTooltipSeries = [
    { label: "Pace", accessor: (d) => `${formatPace(d.pace)} / mile`, color: PACE_COLOR },
    heartRateSeries,
    { label: "Heartbeats per Mile", accessor: (d) => d.beats_per_mile && Math.round(d.beats_per_mile).toString(), color: "#fff" },
    { label: "Distance", accessor: (d) => `${d.miles.toFixed(2)} miles`, color: "#fff" },
    { label: "Runs", accessor: (d) => d.run_count.toString(), color: "#fff" },
];

function EfficiencyPanel({ title, data, dataKey, color, isDaily, tooltipSeries, yAxisProps }) {
    return (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ textAlign: 'center', fontSize: 14, fontWeight: 'bold' }}>{title}</div>
            <div style={{ flex: 1, minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                    {/* syncId shows the tooltip for the same date on both panels */}
                    <LineChart data={data} syncId="running-efficiency" margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
                        <CartesianGrid vertical={false} stroke="#888" strokeOpacity={0.25} />
                        <XAxis dataKey="start_date" />
                        <YAxis width={50} {...yAxisProps} />
                        <Tooltip content={<CustomTooltip isDaily={isDaily} series={tooltipSeries} />} />
                        <Line
                            type="linear"
                            dataKey={dataKey}
                            stroke={color}
                            strokeWidth={2}
                            dot={{ r: 3, fill: color }}
                            connectNulls
                        />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

export default function RunningEfficiencyPlot({ data, isDaily = false }) {
    const chartData = buildChartData(data, isDaily);

    return (
        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* The pace axis is reversed so that faster is higher */}
            <EfficiencyPanel
                title="Pace (min / mile, faster is higher)"
                data={chartData}
                dataKey="pace"
                color={PACE_COLOR}
                tooltipSeries={paceTooltipSeries}
                isDaily={isDaily}
                yAxisProps={{
                    reversed: true,
                    domain: [540, 690],
                    ticks: [540, 570, 600, 630, 660, 690],
                    tickFormatter: formatPace,
                }}
            />
            <EfficiencyPanel
                title="Average Heart Rate (bpm)"
                data={chartData}
                dataKey="heart_rate"
                color={HEART_RATE_COLOR}
                tooltipSeries={[heartRateSeries]}
                isDaily={isDaily}
                yAxisProps={{ domain: [120, 160], ticks: [120, 130, 140, 150, 160] }}
            />
        </div>
    );
}
