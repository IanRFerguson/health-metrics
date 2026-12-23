import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from 'recharts';
import CustomTooltip from './CustomTooltip';

const RUN_COLOR = "#16a34a";
const STRENGTH_COLOR = "#3b82f6";

// Scores are normalized to 0 - 100 across four levels, so each level sits on a third.
// See the "intensity" criteria in src/scores/workout_scores/constants.py
const INTENSITY_LEVELS = [
    { value: 0, label: "Low" },
    { value: 33.3, label: "Moderate" },
    { value: 66.7, label: "Hard" },
    { value: 100, label: "Very hard" },
];

const formatLevel = (value) => INTENSITY_LEVELS.find(level => level.value === value)?.label ?? value;

const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

// Pulls one category's score out of a row. Returns nulls when there was no scored
// workout, so the chart shows a gap instead of a zero
function getCategoryIntensity(row, category, isDaily) {
    if (isDaily) {
        const workouts = (row.daily_workouts ?? []).filter(
            w => w.workout_category === category && w.intensity_score_normalized != null
        );
        return {
            score: average(workouts.map(w => w.intensity_score_normalized)),
            heartRate: average(workouts.map(w => w.average_heart_rate).filter(hr => hr != null).map(Number)),
        };
    }

    const summary = (row.intensity_by_workout_category ?? []).find(c => c.workout_category === category);
    return {
        score: summary?.avg_intensity_score_normalized ?? null,
        count: summary?.workout_count ?? null,
    };
}

const formatScore = (score) => score === null ? null : `${Math.round(score)} / 100`;
const formatHeartRate = (heartRate) => heartRate === null ? null : `${Math.round(heartRate)} bpm`;

const weeklyTooltipSeries = [
    { label: "Running", accessor: (d) => formatScore(d.run.score), color: RUN_COLOR },
    { label: "Runs", accessor: (d) => d.run.count?.toString(), color: RUN_COLOR },
    { label: "Weight Lifting", accessor: (d) => formatScore(d.strength.score), color: STRENGTH_COLOR },
    { label: "Lifts", accessor: (d) => d.strength.count?.toString(), color: STRENGTH_COLOR },
];

const dailyTooltipSeries = [
    { label: "Running", accessor: (d) => formatScore(d.run.score), color: RUN_COLOR },
    { label: "Running Avg Heart Rate", accessor: (d) => formatHeartRate(d.run.heartRate), color: RUN_COLOR },
    { label: "Weight Lifting", accessor: (d) => formatScore(d.strength.score), color: STRENGTH_COLOR },
    { label: "Lifting Avg Heart Rate", accessor: (d) => formatHeartRate(d.strength.heartRate), color: STRENGTH_COLOR },
];

export default function IntensityPlot({ data, isDaily = false }) {
    const chartData = data
        .map(row => ({
            start_date: row.start_date,
            run: getCategoryIntensity(row, 'RUN', isDaily),
            strength: getCategoryIntensity(row, 'STRENGTH', isDaily),
        }))
        // Most days have no run or lift, so only plot the ones that do
        .filter(row => !isDaily || row.run.score !== null || row.strength.score !== null);

    return (
        <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid vertical={false} stroke="#888" strokeOpacity={0.25} />
            <XAxis dataKey="start_date" />
            <YAxis
                domain={[0, 100]}
                ticks={INTENSITY_LEVELS.map(level => level.value)}
                tickFormatter={formatLevel}
                width={70}
            />
            <Tooltip content={<CustomTooltip isDaily={isDaily} series={isDaily ? dailyTooltipSeries : weeklyTooltipSeries} />} />
            <Legend />

            {/* Weeks without a run or lift are bridged, the dots mark the weeks with data */}
            <Line
                type="linear"
                dataKey="run.score"
                stroke={RUN_COLOR}
                name="Running"
                strokeWidth={2}
                dot={{ r: 4, fill: RUN_COLOR }}
                connectNulls
            />
            <Line
                type="linear"
                dataKey="strength.score"
                stroke={STRENGTH_COLOR}
                name="Weight Lifting"
                strokeWidth={2}
                dot={{ r: 4, fill: STRENGTH_COLOR }}
                connectNulls
            />
        </LineChart>
    );
}
