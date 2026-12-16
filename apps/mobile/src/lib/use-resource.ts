import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { ApiError } from './api';
import { useAuth } from './auth';
import { useLocale } from './locale';

export function useFocusedResource<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const { signOut } = useAuth();
  const { t } = useLocale();

  const refresh = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setData(await load());
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await signOut();
      } else {
        setError(caught instanceof Error ? caught.message : t('تعذر تحميل البيانات.', 'Could not load this information.'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [load, signOut, t]);

  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));

  return { data, loading, refreshing, error, refresh };
}
