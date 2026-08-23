// 容錯防護檔：避免舊組件引入 Firebase 時導致 React 崩潰

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

// 補上 handleFirestoreError 避免 BarPostCard.tsx 報錯
export const handleFirestoreError = (error: any, operationType?: any, path?: string) => {
  console.warn('Firestore 錯誤擋截（已切換至自建 API）:', error, operationType, path);
};

// 空物件 Dummy 外包裝，防止舊元件撞到 null
export const auth = {} as any;
export const db = {} as any;