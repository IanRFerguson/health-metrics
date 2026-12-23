import { useEffect, useState } from "react";
import { CACHE_DURATION_MS } from "./components/Constants.js";

// Returns the JSON response from sessionStorage if it's fresh, otherwise from the API
async function fetchCached(endpoint, signal) {
    const cacheKey = `api_${endpoint}`;

    try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey));
        if (cached && Date.now() - cached.timestamp < CACHE_DURATION_MS) return cached.data;
    } catch (cacheError) {
        console.warn('Failed to read cached data, fetching fresh:', cacheError);
    }

    const response = await fetch(endpoint, { signal });
    if (!response.ok) throw new Error(`Failed to fetch ${endpoint}: ${response.status}`);
    const data = await response.json();

    try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), data }));
    } catch (storageError) {
        // Continue without caching
        console.warn('Failed to cache data:', storageError);
    }

    return data;
}

// Loads an API endpoint. When the endpoint changes, the previous request is cancelled
// and its data is no longer returned, so a slow response can't show up in the wrong chart
export default function useApiData(endpoint) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({ request: null, data: null, error: null });
    const request = `${endpoint}#${attempt}`;

    useEffect(() => {
        const controller = new AbortController();

        fetchCached(endpoint, controller.signal)
            .then(data => ({ request, data, error: null }))
            .catch(error => {
                if (!controller.signal.aborted) console.error(error);
                return { request, data: null, error: error.message };
            })
            .then(newResult => {
                if (!controller.signal.aborted) setResult(newResult);
            });

        return () => controller.abort();
    }, [endpoint, request]);

    const isCurrent = result.request === request;

    return {
        data: isCurrent ? result.data : null,
        error: isCurrent ? result.error : null,
        loading: !isCurrent,
        retry: () => setAttempt(attempt + 1),
    };
}
