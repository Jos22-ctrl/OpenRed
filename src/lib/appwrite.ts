import { Client, Account, Databases, ID, Query } from 'appwrite';

export const appwriteConfig = {
  endpoint: import.meta.env.VITE_APPWRITE_ENDPOINT as string | undefined,
  projectId: import.meta.env.VITE_APPWRITE_PROJECT_ID as string | undefined,
  databaseId: import.meta.env.VITE_APPWRITE_DATABASE_ID as string | undefined,
  usersCollectionId: import.meta.env.VITE_APPWRITE_USERS_COLLECTION_ID as string | undefined,
};

export const isAppwriteConfigured = Boolean(
  appwriteConfig.endpoint &&
  appwriteConfig.projectId &&
  appwriteConfig.databaseId &&
  appwriteConfig.usersCollectionId
);

const client = new Client();

if (appwriteConfig.endpoint && appwriteConfig.projectId) {
  client.setEndpoint(appwriteConfig.endpoint).setProject(appwriteConfig.projectId);
}

export const account = new Account(client);
export const databases = new Databases(client);
export { ID, Query };
export default client;
