import HealthMetrics from "./health_metrics/HealthMetrics";
import MetricCards from "./metric_cards/MetricCards";
import StatsTable from "./stats_table/StatsTable";
import "./Dashboard.css";

// Years with a static year-in-review page in public/wrapped/<year>.html.
// Vite copies public/ into dist/ as-is, and Flask serves dist/ under /static
const WRAPPED_YEARS = [2026];

function Dashboard({ year }) {
    return (
        <div>
            <HealthMetrics year={year} />
            <MetricCards year={year} />
            <StatsTable year={year} />
            {WRAPPED_YEARS.includes(Number(year)) && (
                <div className="wrapped-link-container">
                    <a className="wrapped-link" href={`${import.meta.env.BASE_URL}wrapped/${year}.html`}>
                        See your {year} Wrapped
                    </a>
                </div>
            )}
        </div>
    );
}

export default Dashboard;
