import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import CustomTooltip from './CustomTooltip';

const RUN_COLOR = "rgba(34, 197, 94, 0.8)";
const STRENGTH_COLOR = "rgba(59, 130, 246, 0.8)";

const formatMinutes = (minutes) => minutes ? `${minutes} min` : null;

const dailyTooltipSeries = [
    { label: "Running", accessor: (d) => formatMinutes(d.run_minutes), color: RUN_COLOR },
    { label: "Strength", accessor: (d) => formatMinutes(d.strength_minutes), color: STRENGTH_COLOR },
    { label: "Active Energy", accessor: (d) => `${Math.round(d.active_energy)} kcal`, color: "#fff" },
];

const aggregatedTooltipSeries = [
    {
        dataKey: "run_count",
        label: "Running",
        color: "rgba(34, 197, 94, 0.8)"
    },
    {
        dataKey: "strength_count",
        label: "Strength",
        color: "rgba(59, 130, 246, 0.8)"
    }
];

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

const formatMonth = (month) => MONTH_NAMES[month - 1] ?? month;

const sumOf = (workouts, key) => workouts.reduce((sum, workout) => sum + (workout[key] ?? 0), 0);

function DailyWorkoutsPlot({ data }) {
    // Each row is a day with a list of workouts. Only runs and lifts are
    // plotted, to match the monthly view
    const chartData = data
        .map(row => {
            const runs = (row.daily_workouts ?? []).filter(w => w.workout_category === 'RUN');
            const lifts = (row.daily_workouts ?? []).filter(w => w.workout_category === 'STRENGTH');
            return {
                start_date: row.start_date,
                run_minutes: sumOf(runs, 'duration_minutes'),
                strength_minutes: sumOf(lifts, 'duration_minutes'),
                active_energy: sumOf([...runs, ...lifts], 'active_energy'),
            };
        })
        .filter(row => row.run_minutes + row.strength_minutes > 0);

    return (
        <BarChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <XAxis dataKey="start_date" />
            <YAxis
                domain={[0, 'auto']}
                label={{ value: 'Duration (min)', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip content={<CustomTooltip isDaily={true} series={dailyTooltipSeries} />} cursor={{ fill: 'transparent' }} />
            <Legend />
            <Bar dataKey="run_minutes" stackId="minutes" name="Running" fill={RUN_COLOR} />
            <Bar dataKey="strength_minutes" stackId="minutes" name="Strength" fill={STRENGTH_COLOR} />
        </BarChart>
    );
}

function AggregatedWorkoutsPlot({ data }) {
    // Pivot rows into one entry per month with separate run/strength counts
    const byMonth = {};
    for (const row of data) {
        if (!byMonth[row.month]) {
            byMonth[row.month] = { month: row.month, run_count: 0, strength_count: 0 };
        }
        if (row.workout_type === 'RUN') {
            byMonth[row.month].run_count = row.workout_count;
        } else {
            byMonth[row.month].strength_count = row.workout_count;
        }
    }
    const chartData = Object.values(byMonth).sort((a, b) => a.month - b.month);

    return (
        <BarChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <XAxis dataKey="month" tickFormatter={formatMonth} />
            <YAxis
                domain={[0, 'auto']}
                label={{ value: 'Total Workouts', angle: -90, position: 'insideLeft' }}
            />
            <Tooltip content={<CustomTooltip isDaily={false} series={aggregatedTooltipSeries} labelFormatter={formatMonth} />} cursor={{ fill: 'transparent' }} />
            <Legend />
            <Bar dataKey="run_count" name="Running" fill="rgba(34, 197, 94, 0.8)" />
            <Bar dataKey="strength_count" name="Strength" fill="rgba(59, 130, 246, 0.8)" />
        </BarChart>
    );
}

export default function WorkoutsPlot({ data, isDaily = false }) {
    return isDaily ? <DailyWorkoutsPlot data={data} /> : <AggregatedWorkoutsPlot data={data} />;
}