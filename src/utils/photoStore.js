// Photos dropped onto the board, kept in IndexedDB under their file's id.
// localStorage (where the rest of the board lives) tops out around 5 MB and
// only holds text; this stores the original file, untouched. Every call
// rejects if the browser blocks or runs out of storage.
const STORE = 'photos';

function run(mode, action) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('wiu-photos', 1);
        open.onupgradeneeded = () => open.result.createObjectStore(STORE);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result;
            const tx = db.transaction(STORE, mode);
            const req = action(tx.objectStore(STORE));
            tx.oncomplete = () => { db.close(); resolve(req.result); };
            tx.onabort = () => { db.close(); reject(tx.error); };
        };
    });
}

export const putPhoto = (id, file) => run('readwrite', (store) => store.put(file, id));

// resolves to undefined when there's no photo under that id
export const getPhoto = (id) => run('readonly', (store) => store.get(id));

// deletes every photo whose id isn't in keepIds
export const prunePhotos = (keepIds) => run('readwrite', (store) => {
    const req = store.getAllKeys();
    req.onsuccess = () => req.result.forEach((id) => { if (!keepIds.includes(id)) store.delete(id); });
    return req;
});
