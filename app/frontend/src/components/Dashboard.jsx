import HealthMetrics from "./health_metrics/HealthMetrics";
import MetricCards from "./metric_cards/MetricCards";
import StatsTable from "./stats_table/StatsTable";

function Dashboard({ year }) {
    return (
        <div>
            <HealthMetrics year={year} />
            <MetricCards year={year} />
            <StatsTable year={year} />
        </div>
    );
}

export default Dashboard;