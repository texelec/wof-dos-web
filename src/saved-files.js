const DB_NAME = "wof-dos";
const STORE = "files";
const KEY = "game";

function withStore(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onerror = tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export const loadSavedFiles = () => withStore("readonly", (store) => store.get(KEY));
export const saveFiles = (files) => withStore("readwrite", (store) => store.put(files, KEY));
export const forgetSavedFiles = () => withStore("readwrite", (store) => store.delete(KEY));
