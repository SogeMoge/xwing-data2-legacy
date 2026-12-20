// HTTP uses JSON. Local previews load the matching script without a file:// fetch.
const XWingBundles = (() => {
  const pending = new Map();

  async function request(name, globalName) {
    if (window[globalName]) return window[globalName];
    if (location.protocol !== 'file:') {
      try {
        const response = await fetch(name + '.json');
        if (response.ok) return await response.json();
      } catch {
        // The script is also available on hosts that cannot serve JSON.
      }
    }
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = name + '.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Cannot load ' + name));
      document.head.appendChild(script);
    });
    if (!window[globalName]) throw new Error('Empty bundle ' + name);
    return window[globalName];
  }

  function load(name, globalName) {
    if (!pending.has(name)) {
      pending.set(name, request(name, globalName).catch(error => {
        pending.delete(name);
        throw error;
      }));
    }
    return pending.get(name);
  }

  return {
    history: () => load('history', 'XWING_HISTORY'),
    details: () => load('details', 'XWING_DETAILS'),
    archive: () => load('releases-archive', 'XWING_RELEASES')
  };
})();
