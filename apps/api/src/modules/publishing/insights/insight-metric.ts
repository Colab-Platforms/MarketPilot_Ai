import { MetaApiError, type MetaPublishApi } from '../publish';

interface InsightResponse {
  data?: Array<{ values?: Array<{ value?: unknown }>; total_value?: { value?: unknown } }>;
}

// Meta retires and renames insight metrics often and rejects the whole call when one name is
// unsupported. Asking for one metric at a time keeps the others. A rejection means "not available"
// (null); auth and transient failures still surface so the caller can react.
export async function readInsight(api: MetaPublishApi, objectId: string, metric: string, token: string): Promise<number | null> {
  try {
    const response = await api.get<InsightResponse>(`/${objectId}/insights`, { metric }, token);
    const entry = response.data?.[0];
    const value = entry?.total_value?.value ?? entry?.values?.[0]?.value;
    return typeof value === 'number' ? value : null;
  } catch (error) {
    if (error instanceof MetaApiError && error.failure === 'rejected') return null;
    throw error;
  }
}
