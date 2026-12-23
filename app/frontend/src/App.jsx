import { useState } from 'react';
import './App.css'
import Header from './components/Header.jsx';
import Dashboard from './components/Dashboard.jsx';
import PasswordGate from './components/PasswordGate.jsx';
import useApiData from './useApiData.js';

function HealthApp() {
  const { data, loading } = useApiData('/api/years');
  const [selectedYear, setSelectedYear] = useState(null);

  if (loading) return <div>Loading...</div>;

  // Latest year first. If the list can't be loaded we still show the current year
  const years = data?.years?.length ? data.years : [new Date().getFullYear()];
  const year = selectedYear ?? years[0];

  return (
    <>
      <div>
        <Header year={year} years={years} onYearChange={setSelectedYear} />
      </div>
      <div>
        <Dashboard year={year} />
      </div>
    </>
  );
}

function App() {
  const isDevelopment = import.meta.env.DEV;

  const content = <HealthApp />;

  if (isDevelopment) {
    return content;
  }

  return (
    // NOTE: The password here is largely included to prevent casual browsing of the app.
    // It is not intended to be a robust security measure.
    <PasswordGate password="shred">
      {content}
    </PasswordGate>
  );
}

export default App
