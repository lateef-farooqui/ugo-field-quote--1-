
import { openDB, DBSchema } from 'idb';

interface UgoDB extends DBSchema {
  photos: {
    key: string;
    value: Blob;
  };
}

const DB_NAME = 'ugo-offline-store';
const STORE_NAME = 'photos';

export const OfflineStorage = {
  async getDB() {
    return openDB<UgoDB>(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  },

  async savePhoto(id: string, blob: Blob): Promise<void> {
    const db = await this.getDB();
    await db.put(STORE_NAME, blob, id);
  },

  async getPhoto(id: string): Promise<Blob | undefined> {
    const db = await this.getDB();
    return db.get(STORE_NAME, id);
  },

  async getPhotoByPrefix(prefix: string): Promise<Blob | undefined> {
    const db = await this.getDB();
    const keys = await db.getAllKeys(STORE_NAME);
    const targetKey = keys.find(k => k.startsWith(prefix));
    if (targetKey) {
        return db.get(STORE_NAME, targetKey);
    }
    return undefined;
  },

  async removePhoto(id: string): Promise<void> {
    const db = await this.getDB();
    await db.delete(STORE_NAME, id);
  },
  
  async clearAll(): Promise<void> {
      const db = await this.getDB();
      await db.clear(STORE_NAME);
  },

  async getAllKeys(): Promise<string[]> {
    const db = await this.getDB();
    return db.getAllKeys(STORE_NAME) as Promise<string[]>;
  }
};
