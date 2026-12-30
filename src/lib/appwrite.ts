import { Client, Account, Databases, ID, Query } from 'appwrite';

/** Datos del proyecto Appwrite de OpenRed */
export const APPWRITE_PROJECT_ID = '6b347f34000715e35615';
export const APPWRITE_PROJECT_NAME = 'OpenRed';
export const APPWRITE_ENDPOINT = 'https://nyc.cloud.appwrite.io/v1';

export const appwriteConfig = {
  endpoint: (import.meta.env.VITE_APPWRITE_ENDPOINT as string | undefined) || APPWRITE_ENDPOINT,
  projectId: (import.meta.env.VITE_APPWRITE_PROJECT_ID as string | undefined) || APPWRITE_PROJECT_ID,
  projectName: APPWRITE_PROJECT_NAME,
  databaseId: import.meta.env.VITE_APPWRITE_DATABASE_ID as string | undefined,
  usersCollectionId: import.meta.env.VITE_APPWRITE_USERS_COLLECTION_ID as string | undefined,
};

/** Se considera configurado con endpoint + projectId (los documentos son opcionales al inicio). */
export const isAppwriteConfigured = Boolean(appwriteConfig.endpoint && appwriteConfig.projectId);

export const hasUsersCollection = Boolean(appwriteConfig.databaseId && appwriteConfig.usersCollectionId);

export const client = new Client()
  .setEndpoint(appwriteConfig.endpoint)
  .setProject(appwriteConfig.projectId);

export const account = new Account(client);
export const databases = new Databases(client);
export { ID, Query };
export default client;

/* ============ Ping único al iniciar ============ */
export type PingStatus = 'loading' | 'ok' | 'error';

let pingStatus: PingStatus = 'loading';
const pingListeners = new Set<(status: PingStatus) => void>();
let pingPromise: Promise<boolean> | null = null;

export function getPingStatus(): PingStatus {
  return pingStatus;
}

export function subscribePing(listener: (status: PingStatus) => void): () => void {
  pingListeners.add(listener);
  return () => { pingListeners.delete(listener); };
}

function setPingStatus(status: PingStatus) {
  pingStatus = status;
  pingListeners.forEach((listener) => listener(status));
}

/** Ejecuta client.ping() una sola vez y expone el resultado para la UI. */
export function pingAppwrite(): Promise<boolean> {
  if (!pingPromise) {
    pingPromise = client
      .ping()
      .then(() => {
        setPingStatus('ok');
        console.info(`[OpenRed] Appwrite ping OK · ${appwriteConfig.endpoint} · ${appwriteConfig.projectName} (${appwriteConfig.projectId})`);
        return true;
      })
      .catch((err) => {
        setPingStatus('error');
        console.warn('[OpenRed] Appwrite ping falló:', err);
        return false;
      });
  }
  return pingPromise;
}
