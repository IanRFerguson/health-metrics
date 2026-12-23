import useApiData from "../useApiData.js";

function Header({ year, years, onYearChange }) {
    const { data } = useApiData('/api/last-updated-at');

    return (
        <header>
            <h1>Health Metrics {year}</h1>
            <p>Models last updated {data && new Date(data.last_updated_at).toLocaleString()}</p>
            {years.length > 1 && (
                <p>
                    <label htmlFor="year-select">Year: </label>
                    <select
                        id="year-select"
                        className="health-metrics-select"
                        value={year}
                        onChange={(e) => onYearChange(Number(e.target.value))}
                    >
                        {years.map(option => <option key={option} value={option}>{option}</option>)}
                    </select>
                </p>
            )}
        </header>
    );
}

export default Header;
