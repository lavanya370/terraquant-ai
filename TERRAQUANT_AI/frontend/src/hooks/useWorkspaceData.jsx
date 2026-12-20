import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  INITIAL_SOIL_RECORDS,
  INITIAL_WATER_RECORDS,
  RECENT_ACTIVITY_DEMO,
} from '../data/demoEnvironmentalData.js';

const WorkspaceDataContext = createContext(null);

export function WorkspaceDataProvider({ children }) {
  const [waterRecords, setWaterRecords] = useState(INITIAL_WATER_RECORDS);
  const [waterSource, setWaterSource] = useState('Demonstration Data');

  const [soilRecords, setSoilRecords] = useState(INITIAL_SOIL_RECORDS);
  const [soilSource, setSoilSource] = useState('Demonstration Data');

  const [predictions, setPredictions] = useState([]);
  const [activityLog, setActivityLog] = useState(RECENT_ACTIVITY_DEMO);
  const [dataPreference, setDataPreference] = useState('demo-labelled');

  const addActivity = useCallback((entry) => {
    setActivityLog((prev) => [
      {
        id: `ACT-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        ...entry,
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const importWaterDataset = useCallback(
    (records, fileName) => {
      setWaterRecords(records);
      setWaterSource(`Uploaded CSV (${fileName})`);
      addActivity({
        type: 'water',
        title: `Imported water CSV: ${fileName}`,
        detail: `${records.length} validated rows loaded locally for analysis`,
        status: 'Uploaded',
      });
    },
    [addActivity],
  );

  const resetWaterDataset = useCallback(() => {
    setWaterRecords(INITIAL_WATER_RECORDS);
    setWaterSource('Demonstration Data');
    addActivity({
      type: 'water',
      title: 'Reset water dataset to demonstration records',
      detail: '8 synthetic placeholder rows restored',
      status: 'Demo',
    });
  }, [addActivity]);

  const importSoilDataset = useCallback(
    (records, fileName) => {
      setSoilRecords(records);
      setSoilSource(`Uploaded CSV (${fileName})`);
      addActivity({
        type: 'soil',
        title: `Imported soil CSV: ${fileName}`,
        detail: `${records.length} validated rows loaded locally for analysis`,
        status: 'Uploaded',
      });
    },
    [addActivity],
  );

  const resetSoilDataset = useCallback(() => {
    setSoilRecords(INITIAL_SOIL_RECORDS);
    setSoilSource('Demonstration Data');
    addActivity({
      type: 'soil',
      title: 'Reset soil dataset to demonstration records',
      detail: '6 synthetic placeholder rows restored',
      status: 'Demo',
    });
  }, [addActivity]);

  const savePrediction = useCallback(
    (result) => {
      const record = {
        id: `PRED-DEMO-${Date.now().toString().slice(-4)}`,
        createdAt: new Date().toISOString(),
        mode: 'Demo Heuristic (Untrained)',
        ...result,
      };
      setPredictions((prev) => [record, ...prev.slice(0, 19)]);
      addActivity({
        type: 'model',
        title: `Generated demo ${result.medium} risk estimate`,
        detail: `Score ${result.score}/100 (${result.riskLevel}) — untrained placeholder`,
        status: 'Demo',
      });
      return record;
    },
    [addActivity],
  );

  const value = useMemo(
    () => ({
      waterRecords,
      waterSource,
      soilRecords,
      soilSource,
      predictions,
      activityLog,
      dataPreference,
      setDataPreference,
      importWaterDataset,
      resetWaterDataset,
      importSoilDataset,
      resetSoilDataset,
      savePrediction,
      addActivity,
    }),
    [
      waterRecords,
      waterSource,
      soilRecords,
      soilSource,
      predictions,
      activityLog,
      dataPreference,
      importWaterDataset,
      resetWaterDataset,
      importSoilDataset,
      resetSoilDataset,
      savePrediction,
      addActivity,
    ],
  );

  return (
    <WorkspaceDataContext.Provider value={value}>
      {children}
    </WorkspaceDataContext.Provider>
  );
}

export function useWorkspaceData() {
  const ctx = useContext(WorkspaceDataContext);
  if (!ctx) {
    throw new Error('useWorkspaceData must be used inside WorkspaceDataProvider');
  }
  return ctx;
}
