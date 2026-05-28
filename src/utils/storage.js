const memoryStore = new Map();

export const get = (key) => {
  if (!memoryStore.has(key)) {
    return null;
  }

  return memoryStore.get(key);
};

export const set = (key, value) => {
  memoryStore.set(key, value);
};

export const clear = (key) => {
  memoryStore.delete(key);
};

export const clearLegacyLocalStorage = (keys = []) => {
  if (typeof localStorage === 'undefined') {
    return;
  }

  keys.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore browser storage failures
    }
  });
};
