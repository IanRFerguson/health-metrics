import { useEffect, useRef, useState } from 'react';
import './GoodDays.css';

const DAY_MS = 24 * 60 * 60 * 1000;

// Keep in sync with src/analytics/models/analytics/good_days/analytics__threshold_by_day.sql
const THRESHOLDS = [
    { key: 'threshold__exercise_minutes', label: '30+ exercise minutes' },
    { key: 'threshold__steps', label: '10,000+ steps' },
    { key: 'threshold__high_impact_workout', label: 'High impact workout' },
    { key: 'threshold__food_score', label: 'Food score' },
    { key: 'threshold__estimated_calories', label: 'Calories' },
    { key: 'threshold__estimated_protein', label: 'Protein' },
];

const STATUSES = {
    good: { className: 'good', label: 'Good day' },
    notGood: { className: 'not-good', label: 'Not a good day' },
    notJudged: { className: 'not-judged', label: 'Not judged' },
};

// All dates here are UTC midnights, to match the date labels built in HealthMetrics.jsx
const parseDate = (label) => Date.parse(`${label} UTC`);
const formatDate = (time, options) => new Date(time).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
const getWeekday = (time) => (new Date(time).getUTCDay() + 6) % 7; // Monday is 0

const getStatus = (row) => {
    if (row?.is_good_day == null) return STATUSES.notJudged;
    return row.is_good_day ? STATUSES.good : STATUSES.notGood;
};

function getNotJudgedReason(row) {
    if (!row) return 'No health data for this day';
    if (!row.scored_food_line_items?.length) return 'No food logged';
    if (row.avg_food_score == null) return 'Food not scored yet';
    return 'Not enough earlier food logs to compare against';
}

function DayDetail({ time, row }) {
    const status = getStatus(row);
    const labelsFor = (value) => THRESHOLDS.filter(t => row?.[t.key] === value).map(t => t.label).join(', ');
    const met = labelsFor(true);
    const missed = labelsFor(false);

    return (
        <div className="good-days-detail" aria-live="polite">
            <strong>{formatDate(time, { weekday: 'long', month: 'long', day: 'numeric' })}: {status.label}</strong>
            {status === STATUSES.notJudged && <div>{getNotJudgedReason(row)}</div>}
            {met && <div>Met: {met}</div>}
            {missed && <div>Missed: {missed}</div>}
        </div>
    );
}

export default function GoodDaysPlot({ data }) {
    const [selected, setSelected] = useState(null);
    const scrollRef = useRef(null);

    // Start at the most recent weeks when the year doesn't fit on screen
    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }, []);

    if (data.length === 0) return <div>No data available</div>;

    const rowsByDate = new Map(data.map(row => [parseDate(row.start_date), row]));
    const lastDay = Math.max(...rowsByDate.keys());
    const firstDay = Date.UTC(new Date(lastDay).getUTCFullYear(), 0, 1);
    const days = Array.from({ length: (lastDay - firstDay) / DAY_MS + 1 }, (_, i) => firstDay + i * DAY_MS);
    const getColumn = (time) => Math.floor(((time - firstDay) / DAY_MS + getWeekday(firstDay)) / 7) + 1;

    const judged = data.filter(row => row.is_good_day != null);
    const goodCount = judged.filter(row => row.is_good_day).length;
    const activeDay = selected ?? lastDay;

    const handleKeyDown = (event) => {
        const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[event.key];
        if (!step) return;
        event.preventDefault();
        const nextDay = Math.min(lastDay, Math.max(firstDay, activeDay + step * DAY_MS));
        setSelected(nextDay);
        const nextCell = event.currentTarget.querySelectorAll('.good-days-cell')[(nextDay - firstDay) / DAY_MS];
        nextCell?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    return (
        <div className="good-days">
            <div className="good-days-summary">
                {goodCount} good days out of {judged.length} judged
                {judged.length > 0 && ` (${Math.round(goodCount / judged.length * 100)}%)`}
            </div>

            <div className="good-days-scroll" ref={scrollRef}>
                <div
                    className="good-days-grid"
                    role="group"
                    aria-label="Good day calendar, use the arrow keys to move between days"
                    tabIndex={0}
                    onKeyDown={handleKeyDown}
                >
                    {days.filter(time => new Date(time).getUTCDate() === 1).map(time => (
                        <div key={`month-${time}`} className="good-days-month" style={{ gridColumn: getColumn(time) }}>
                            {formatDate(time, { month: 'short' })}
                        </div>
                    ))}
                    {days.map(time => (
                        <div
                            key={time}
                            className={`good-days-cell ${getStatus(rowsByDate.get(time)).className} ${time === activeDay ? 'selected' : ''}`}
                            style={{ gridColumn: getColumn(time), gridRow: getWeekday(time) + 2 }}
                            onMouseEnter={() => setSelected(time)}
                            onClick={() => setSelected(time)}
                        />
                    ))}
                </div>
            </div>

            <div className="good-days-legend">
                {Object.values(STATUSES).map(status => (
                    <span key={status.label}>
                        <div className={`good-days-cell ${status.className}`} />
                        {status.label}
                    </span>
                ))}
            </div>

            <DayDetail time={activeDay} row={rowsByDate.get(activeDay)} />
        </div>
    );
}
