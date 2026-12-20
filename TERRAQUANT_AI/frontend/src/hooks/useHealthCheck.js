import { useCallback, useEffect, useRef, useState } from 'react';
import { formatApiError, getHealthStatus } from '../services/api.js';

export function useHealthCheck() {
  const [state, setState] = useState({
    status: 'checking',
    data: null,
    error: null,
  });
  const retryTimerRef = useRef(null);

  const check = useCallback(async (isAutoRetry = false) => {
    if (!isAutoRetry) {
      setState((prev) => ({ ...prev, status: 'checking', error: null }));
    }
    try {
      const data = await getHealthStatus();
      setState({ status: 'online', data, error: null });
    } catch (err) {
      const message = formatApiError(err, 'Unable to reach backend API.');
      setState({ status: 'offline', data: null, error: message });
      // Schedule one gentle background recheck in case FastAPI was mid-reload
      if (!isAutoRetry && !retryTimerRef.current) {
        retryTimerRef.current = window.setTimeout(() => {
          retryTimerRef.current = null;
          check(true);
        }, 2500);
      }
    }
  }, []);

  useEffect(() => {
    check(false);
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [check]);

  return { ...state, refresh: () => check(false) };
}
