const API_BASE_URL = 'http://localhost:5000/api';

/**
 * 通用 Fetch 封裝
 */
async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  const result = await response.json();
  if (!response.ok || result.success === false) {
    throw new Error(result.error || 'API 請求失敗');
  }

  return result.data;
}

// --------------------------------------------------
// API 導出函數
// --------------------------------------------------

// 1. 行程 (Trips)
export const getTripsAPI = () => request<any[]>('/trips');

export const getTripByIdAPI = (id: string) => request<any>(`/trips/${id}`);

export const createTripAPI = (tripData: any) =>
  request<any>('/trips', {
    method: 'POST',
    body: JSON.stringify(tripData),
  });

// 2. 留言 (Comments)
export const getTripCommentsAPI = (tripId: string) =>
  request<any[]>(`/trips/${tripId}/comments`);

export const addTripCommentAPI = (tripId: string, text: string, authorId?: number) =>
  request<any>(`/trips/${tripId}/comments`, {
    method: 'POST',
    body: JSON.stringify({ text, author_id: authorId || 1 }),
  });