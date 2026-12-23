import "./MetricCards.css";
import useApiData from "../../useApiData.js";

function MetricCard({ label, loading, value }) {
    return (
        <div className="metric-card">
            <div className="metric-label">{label}</div>
            <div className="metric-value">{loading ? '...' : value ?? 'N/A'}</div>
        </div>
    );
}

function MetricCards({ year }) {
    const miles = useApiData(`/api/total-miles-run?year=${year}`);
    const goal = useApiData(`/api/weekly-running-goal-met?year=${year}`);

    const totalMiles = miles.data?.total_miles_run;
    // This is null until the year's first full week is over
    const goalRate = goal.data?.pct_weeks_running_goal_met;

    return (
        <div className="metric-cards-container">
            <MetricCard
                label="Total Miles Run"
                loading={miles.loading}
                value={totalMiles == null ? null : Number(totalMiles).toFixed(2)}
            />
            <MetricCard
                label="Weekly Running Goal Met"
                loading={goal.loading}
                value={goalRate == null ? null : `${(goalRate * 100).toFixed(0)}%`}
            />
        </div>
    );
}

export default MetricCards;
