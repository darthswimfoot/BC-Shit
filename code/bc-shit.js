(async () => {
  "use strict";
  void 0;
  const itemName = "TogrutaHeadTailsSmallFront";
  const backItemName = "TogrutaHeadTailsSmallBack";
  const textureRoot = "https://cdn.jsdelivr.net/gh/darthswimfoot/BC-Shit@33e53a9ae92e3c4a1cb14b2befe5ba44b392b60e/sprites/";
  const sourceTexture = textureRoot + "togrutaheadtailssmallfront.png";
  const stripeSourceTexture = textureRoot + "togrutaheadtailssmallfrontstripes.png";
  const backSourceTexture = textureRoot + "togrutaheadtailssmallback.png";
  const backStripeSourceTexture = textureRoot + "togrutaheadtailssmallbackstripes.png";
  // All four textures share a 300x500 canvas, but the new artwork is
  // offset within that canvas: move the front 50px left and up, and the
  // back 50px right. Apply identical transforms to each stripe overlay.
  async function shiftTexture(url, offsetX, offsetY) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    let response;
    try { response = await fetch(url, { signal: controller.signal }); }
    finally { clearTimeout(timeoutId); }
    if (!response.ok) throw new Error("HTTP " + response.status);
    const bitmap = await createImageBitmap(await response.blob());
    try {
      if (bitmap.width !== 300 || bitmap.height !== 500) return url;
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 500;
      const context = canvas.getContext("2d");
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, offsetX, offsetY);
      return canvas.toDataURL("image/png");
    } finally { bitmap.close?.(); }
  }
  let alignedFrontTexture = sourceTexture;
  let alignedFrontStripeTexture = stripeSourceTexture;
  let alignedBackTexture = backSourceTexture;
  let alignedBackStripeTexture = backStripeSourceTexture;
  try { alignedFrontTexture = await shiftTexture(sourceTexture, -50, -50); }
  catch (error) { void 0; }
  try { alignedFrontStripeTexture = await shiftTexture(stripeSourceTexture, -50, -50); }
  catch (error) { void 0; }
  try { alignedBackTexture = await shiftTexture(backSourceTexture, 50, 0); }
  catch (error) { void 0; }
  try { alignedBackStripeTexture = await shiftTexture(backStripeSourceTexture, 50, 0); }
  catch (error) { void 0; }
  if (window.__bcShitHeadTailsInstalled) {
    alert("BC-Shit is already installed for this game session.");
    return;
  }
  const restores = [];
  const groupDef = window.AssetFemale3DCG?.find(g => g.Group === "HairFront");
  const group = window.AssetGroupGet?.("Female3DCG", "HairFront");
  // Most standard hair assets are listed as strings in the raw group
  // definition. Only some specialized assets are objects with Name/Layer.
  // Normalize string entries to a minimal definition instead of spreading
  // a string into numeric character properties.
  const frontEntry = groupDef?.Asset?.find(a =>
    (typeof a === "string" && a === "HairFront1") ||
    (a && typeof a === "object" && a.Name === "HairFront1")
  ) || groupDef?.Asset?.find(a =>
    (typeof a === "string" && a === "FrontHair1") ||
    (a && typeof a === "object" && a.Name === "FrontHair1")
  ) || groupDef?.Asset?.[0];
  const base = typeof frontEntry === "string" ? { Name: frontEntry } : frontEntry;
  const backGroupDef = window.AssetFemale3DCG?.find(g => g.Group === "HairBack");
  const backGroup = window.AssetGroupGet?.("Female3DCG", "HairBack");
  // HairBack1 is also a valid base when it has no explicit Layer array:
  // AssetAdd/AssetBuildLayer supplies the engine's normal single layer.
  // Avoid borrowing a different hairstyle's multi-layer setup.
  const backEntry = backGroupDef?.Asset?.find(a =>
    (typeof a === "string" && a === "HairBack1") ||
    (a && typeof a === "object" && a.Name === "HairBack1")
  ) || backGroupDef?.Asset?.find(a => typeof a === "string") || backGroupDef?.Asset?.[0];
  const backBase = typeof backEntry === "string" ? { Name: backEntry } : backEntry;
  if (!groupDef || !group || !base || !backGroupDef || !backGroup || !backBase) {
    alert("Togruta head-tails: no usable HairFront or HairBack template was found.");
    return;
  }
  // AssetGroup definitions commonly list hair assets as strings, so the raw
  // entries do not contain layer drawing metadata. Reuse each native asset's
  // fully-built first layer as the basis for both custom layers. This preserves
  // R133's resolved parent-group and drawing configuration instead of creating
  // bare layer records that can lack the metadata required by CommonDraw.
  const frontRuntimeTemplate = window.AssetGet("Female3DCG", "HairFront", "HairFront1");
  const backRuntimeTemplate = window.AssetGet("Female3DCG", "HairBack", "HairBack1");
  const makeTogrutaLayers = (runtimeTemplate, rawTemplate, priority) => {
    const templateLayer = runtimeTemplate?.Layer?.[0] || rawTemplate?.Layer?.[0] || {};
    return [
      { ...templateLayer, Name: "Main", ...(priority == null ? {} : { Priority: priority }) },
      { ...templateLayer, Name: "Stripes", ...(priority == null ? {} : { Priority: priority }) }
    ];
  };
  const frontTogrutaLayers = makeTogrutaLayers(frontRuntimeTemplate, base);
  // HairBack1's first runtime layer carries Priority 5. Since an explicit
  // layer priority overrides the asset-level priority in AssetMapLayer,
  // set both custom back layers to the intended depth explicitly.
  const backTogrutaLayers = makeTogrutaLayers(backRuntimeTemplate, backBase, 50);
  const mapImageUrl = url => {
    if (typeof url !== "string") return url;
    const path = url.split("?")[0];
    // Match every image variant the game may request (preview, inventory,
    // size, and layer textures), not just the few known suffixes. A first-time
    // asset render can request a different variant than later cached renders.
    // The renderer may build paths from DynamicGroupName, asset group,
    // or inventory paths depending on the drawing context. The unique asset
    // name is the stable part across those variants.
    // URL builders in the game and cache may normalize asset-name casing.
    // Compare case-insensitively so the first uncached request is redirected too.
    const lowerPath = path.toLowerCase();
    if (lowerPath.includes(itemName.toLowerCase())) {
      return lowerPath.includes("stripes") ? alignedFrontStripeTexture : alignedFrontTexture;
    }
    if (lowerPath.includes(backItemName.toLowerCase())) {
      return lowerPath.includes("stripes") ? alignedBackStripeTexture : alignedBackTexture;
    }
    return url;
  };
  // Resolve R133 caches whether the game exposes them as window properties
  // or as top-level lexical bindings.
  const getGameCache = name => {
    if (name === "DrawImageCache") {
      if (window.DrawImageCache) return window.DrawImageCache;
      try { if (typeof DrawImageCache !== "undefined") return DrawImageCache; } catch {}
    }
    if (name === "GLDrawImageCache") {
      if (window.GLDrawImageCache) return window.GLDrawImageCache;
      try { if (typeof GLDrawImageCache !== "undefined") return GLDrawImageCache; } catch {}
    }
    return null;
  };
  // R133 has separate decoded-image and WebGL texture caches. Wait for them
  // to exist before hooking; the game can initialize these after script tags.
  async function waitForGameCaches() {
    const started = Date.now();
    while (Date.now() - started < 12000) {
      if (getGameCache("DrawImageCache") || getGameCache("GLDrawImageCache")) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  await waitForGameCaches();
  if (!window.__bcShitTogrutaCacheGetInstalled) {
    const pendingTextureEntries = new WeakSet();
    const redrawAfterTextureReady = (entry, url) => {
      if (!entry || (typeof entry !== "object" && typeof entry !== "function") || pendingTextureEntries.has(entry)) return;
      if (typeof entry.isLoaded === "function" && entry.isLoaded() && entry.data) return;
      if (typeof entry.isDoneLoading !== "function") return;
      pendingTextureEntries.add(entry);
      const started = Date.now();
      const check = () => {
        if (typeof entry.isLoaded === "function" && entry.isLoaded() && entry.data) {
          void 0;
          try {
            if (window.Player) window.Player.MustDraw = true;
            if (typeof window.CharacterLoadCanvasAll === "function") window.CharacterLoadCanvasAll();
          } catch (error) {
            void 0;
          }
          return;
        }
        if (entry.isDoneLoading() || Date.now() - started >= 15000) {
          void 0;
          return;
        }
        setTimeout(check, 50);
      };
      setTimeout(check, 50);
    };
    const hookedCaches = [];
    for (const cacheName of ["DrawImageCache", "GLDrawImageCache"]) {
      const cache = getGameCache(cacheName);
      if (!cache || typeof cache.get !== "function") {
        void 0;
        continue;
      }
      const originalCacheGet = cache.get;
      cache.get = function (url, ...args) {
        const mappedUrl = mapImageUrl(url);
        const entry = originalCacheGet.call(this, mappedUrl, ...args);
        if (mappedUrl !== url) {
          void 0;
          redrawAfterTextureReady(entry, mappedUrl);
        }
        return entry;
      };
      hookedCaches.push({ cache, originalCacheGet, cacheName });
      void 0;
    }
    let originalGlLoadImage = null;
    if (typeof window.GLDrawLoadImage === "function") {
      originalGlLoadImage = window.GLDrawLoadImage;
      window.GLDrawLoadImage = function (gl, url, ...args) {
        const mappedUrl = mapImageUrl(url);
        if (mappedUrl !== url) void 0;
        return originalGlLoadImage.call(this, gl, mappedUrl, ...args);
      };
      void 0;
    } else {
      void 0;
    }
    window.__bcShitTogrutaCacheGetInstalled = true;
    void 0;
    restores.push(() => {
      for (const item of hookedCaches) item.cache.get = item.originalCacheGet;
      if (originalGlLoadImage) window.GLDrawLoadImage = originalGlLoadImage;
      delete window.__bcShitTogrutaCacheGetInstalled;
    });
  }

  // Keep a fetch redirect as a fallback for other code paths which load an
  // asset directly instead of consulting DrawImageCache.
  if (!window.__bcShitTogrutaFetchInstalled) {
    const originalFetch = window.fetch;
    window.fetch = function (input, init) {
      const requestUrl = typeof input === "string" ? input
        : input && typeof input.url === "string" ? input.url : "";
      const mappedUrl = mapImageUrl(requestUrl);
      const isTogrutaCdnUrl = typeof requestUrl === "string" && requestUrl.startsWith(textureRoot);
      if (mappedUrl !== requestUrl || isTogrutaCdnUrl) {
        // R133 may already have redirected the cache key to our CDN URL before
        // fetch runs. Handle those URLs too, not only original game asset paths.
        // Merge Request and init headers, then remove conditional headers that
        // jsDelivr rejects during CORS preflight.
        const headers = new Headers(input instanceof Request ? input.headers : undefined);
        new Headers(init?.headers || undefined).forEach((value, key) => headers.set(key, value));
        headers.delete("if-none-match");
        headers.delete("if-modified-since");
        const safeInit = { ...(init || {}), headers, cache: "no-store" };
        return originalFetch.call(this, mappedUrl, safeInit);
      }
      return originalFetch.call(this, input, init);
    };
    window.__bcShitTogrutaFetchInstalled = true;
    restores.push(() => {
      window.fetch = originalFetch;
      delete window.__bcShitTogrutaFetchInstalled;
    });
  }

  // Preload BOTH R133 caches before making the assets selectable. The
  // decoded-image cache alone does not warm GLDrawImageCache, which can cause
  // the first selection to render without the texture.
  async function preloadGameCache(cacheName, url) {
    const cache = getGameCache(cacheName);
    if (!cache || typeof cache.get !== "function") { void 0; return; }
    let entry;
    try {
      entry = cache.get(url);
    } catch (error) {
      void 0;
      return;
    }
    if (!entry || typeof entry.isDoneLoading !== "function") { void 0; return; }
    const started = Date.now();
    while (!entry.isDoneLoading() && Date.now() - started < 15000) {
      if (entry.state === "error" || entry.state === "failed" || entry.isFailing?.()) {
        void 0;
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
      try {
        entry = cache.get(url) || entry;
      } catch { /* retain the original entry while it finishes */ }
    }
    if (!entry.isDoneLoading() || !entry.data) {
      void 0;
    } else {
      void 0;
    }
  }

  // Let R133's native ImageCache own decoding and cache state. Do not insert
  // HTMLImageElement objects into its caches: DrawImageCache expects decoded
  // ImageBitmaps, while GLDrawImageCache stores GL texture data.
  void 0;
  await Promise.all([
    preloadGameCache("DrawImageCache", alignedFrontTexture),
    preloadGameCache("DrawImageCache", alignedFrontStripeTexture),
    preloadGameCache("DrawImageCache", alignedBackTexture),
    preloadGameCache("DrawImageCache", alignedBackStripeTexture),
    preloadGameCache("GLDrawImageCache", alignedFrontTexture),
    preloadGameCache("GLDrawImageCache", alignedFrontStripeTexture),
    preloadGameCache("GLDrawImageCache", alignedBackTexture),
    preloadGameCache("GLDrawImageCache", alignedBackStripeTexture)
  ]);

  try {
    if (!window.AssetGet("Female3DCG", "HairFront", itemName)) {
      window.AssetAdd(group, {
        ...base, Name: itemName, Description: "Togruta Small",
        DescriptionPlural: "Togruta Small",
        DefaultColor: ["#FFFFFF", "#FFFFFF"],
        Layer: frontTogrutaLayers
      }, window.AssetFemale3DCGExtended, groupDef);
    }
    if (!window.AssetGet("Female3DCG", "HairBack", backItemName)) {
      const backAssetData = {
        ...backBase, Name: backItemName, Description: "Togruta Small",
        DescriptionPlural: "Togruta Small", Priority: 999999, LayerPriority: 999999,
        DefaultColor: ["#FFFFFF", "#FFFFFF"],
        Layer: backTogrutaLayers
      };
      window.AssetAdd(backGroup, backAssetData, window.AssetFemale3DCGExtended, backGroupDef);
    }
  } catch (error) {
    restores.reverse().forEach(restore => restore());
    void 0;
    alert("Could not register Togruta head-tails. Check the browser console.");
    return;
  }

  // Set the registered asset's display description directly as well as
  // intercepting the game's name helpers. The internal Name stays stable.
  const registeredTogrutaAsset = window.AssetGet("Female3DCG", "HairFront", itemName);
  if (registeredTogrutaAsset) {
    registeredTogrutaAsset.Description = "Togruta Small";
    registeredTogrutaAsset.DescriptionPlural = "Togruta Small";
    registeredTogrutaAsset.DefaultColor = ["#FFFFFF", "#FFFFFF"];
    // Do not overwrite Layer here: AssetAdd has already converted the raw definitions
    // into fully mapped runtime layers (Alpha, Priority, PoseMapping, etc.).
  }
  const registeredTogrutaBackAsset = window.AssetGet("Female3DCG", "HairBack", backItemName);
  if (registeredTogrutaBackAsset) {
    registeredTogrutaBackAsset.Description = "Togruta Small";
    registeredTogrutaBackAsset.DescriptionPlural = "Togruta Small";
    registeredTogrutaBackAsset.Priority = 999999;
    registeredTogrutaBackAsset.LayerPriority = 999999;
    registeredTogrutaBackAsset.DefaultColor = ["#FFFFFF", "#FFFFFF"];
    // Do not overwrite Layer here: AssetAdd has already converted the raw definitions
    // into fully mapped runtime layers (Alpha, Priority, PoseMapping, etc.).
  }

  // Return modded layer labels directly from TextCache.get so the first
  // color-menu draw never briefly displays MISSING TEXT, even before CSV load.
  const togrutaLayerLabels = {
    [itemName + "Main"]: "Main",
    [itemName + "Stripes"]: "Stripes",
    ["HairFront" + itemName + "Main"]: "Main",
    ["HairFront" + itemName + "Stripes"]: "Stripes",
    [backItemName + "Main"]: "Main",
    [backItemName + "Stripes"]: "Stripes",
    ["HairBack" + backItemName + "Main"]: "Main",
    ["HairBack" + backItemName + "Stripes"]: "Stripes"
  };
  const installTogrutaTextCacheHook = () => {
    let cacheClass;
    try {
      if (typeof TextCache === "function") cacheClass = TextCache;
    } catch {}
    if (!cacheClass || !cacheClass.prototype || typeof cacheClass.prototype.get !== "function") {
      return false;
    }
    if (cacheClass.prototype.__bcShitTogrutaLabels) return true;
    const originalGet = cacheClass.prototype.get;
    cacheClass.prototype.get = function (key, ...args) {
      if (Object.prototype.hasOwnProperty.call(togrutaLayerLabels, key)) {
        return togrutaLayerLabels[key];
      }
      return originalGet.call(this, key, ...args);
    };
    Object.defineProperty(cacheClass.prototype, "__bcShitTogrutaLabels", { value: true });
    return true;
  };

  let togrutaLabelCache = null;
  let togrutaLabelRebuildUnsubscribe = null;
  const setTogrutaLayerLabels = () => {
    installTogrutaTextCacheHook();
    let names;
    try {
      if (typeof ItemColorLayerNames !== "undefined") names = ItemColorLayerNames;
    } catch {}
    if (!names && window.ItemColorLayerNames) names = window.ItemColorLayerNames;
    if (!names || !names.cache || typeof names.cache !== "object") return false;

    const applyLabels = () => {
      if (names.cache && typeof names.cache === "object") {
        Object.assign(names.cache, togrutaLayerLabels);
      }
    };
    if (names !== togrutaLabelCache) {
      if (typeof togrutaLabelRebuildUnsubscribe === "function") {
        togrutaLabelRebuildUnsubscribe();
      }
      togrutaLabelCache = names;
      togrutaLabelRebuildUnsubscribe = typeof names.onRebuild === "function"
        ? names.onRebuild(applyLabels, false)
        : null;
    }
    applyLabels();
    return true;
  };
  // Install early if TextCache exists; retry to catch lazy initialization.
  installTogrutaTextCacheHook();
  setInterval(setTogrutaLayerLabels, 250);

  if (!window.__bcShitTogrutaNameInstalled) {
    if (typeof window.AssetDescription === "function") {
      const originalAssetDescription = window.AssetDescription;
      window.AssetDescription = function (...args) {
        if (args.some(arg => arg && typeof arg === "object" &&
            (arg.Name === itemName || arg === registeredTogrutaAsset))) return "Togruta Small";
        if (args.some(arg => arg && typeof arg === "object" && (arg.Name === backItemName || arg === registeredTogrutaBackAsset))) return "Togruta Small";
        return originalAssetDescription.apply(this, args);
      };
    }
    if (typeof window.TextGet === "function") {
      const originalTextGet = window.TextGet;
      window.TextGet = function (key, ...args) {
        if (typeof key === "string" &&
            (key.includes(itemName) || key === "HairFront" + itemName ||
             key === "AssetHairFront" + itemName)) return "Togruta Small";
        if (typeof key === "string" && (key.includes(backItemName) || key === "HairBack" + backItemName || key === "AssetHairBack" + backItemName)) return "Togruta Small";
        // The multiplayer chat-mode selector owns this key in Text_ChatSelect.csv.
        // Resolve it against that screen's cache explicitly in case TextGet is
        // called while the active screen is still the login screen.
        if (key === "FemaleOnlyChat" && typeof window.TextGetInScope === "function") {
          try {
            const scopedText = window.TextGetInScope("ChatSelect", key);
            if (typeof scopedText === "string" && !scopedText.startsWith("MISSING TEXT IN")) {
              return scopedText;
            }
          } catch {}
        }
        return originalTextGet.call(this, key, ...args);
      };
    }
    window.__bcShitTogrutaNameInstalled = true;
  }

  // Keep the two Togruta head-tail assets paired on every character.
  // Use the game's inventory APIs so appearance state, rendering, and sync all
  // follow the same path as a normal manual equip/unequip.
  if (
    typeof window.InventoryWear === "function" &&
    typeof window.InventoryRemove === "function" &&
    !window.__bcShitTogrutaPairingInstalled
  ) {
    const originalInventoryWear = window.InventoryWear;
    const originalInventoryRemove = window.InventoryRemove;
    const pairingCharacters = new WeakSet();
    const getWornAssetName = (character, groupName) => {
      const item = character?.Appearance?.find(entry =>
        entry?.Asset?.Group?.Name === groupName
      );
      return item?.Asset?.Name || null;
    };
    const getWornTogrutaItem = (character, groupName, assetName) =>
      character?.Appearance?.find(entry =>
        entry?.Asset?.Group?.Name === groupName &&
        entry?.Asset?.Name === assetName
      ) || null;
    const cloneTogrutaColor = color =>
      Array.isArray(color) ? color.slice() : color;
    const copyTogrutaColors = (sourceItem, targetItem) => {
      if (!sourceItem || !targetItem) return false;
      const sourceColor = sourceItem.Color;
      const targetColor = targetItem.Color;
      if (Array.isArray(sourceColor)) {
        const nextColor = Array.isArray(targetColor) ? targetColor.slice() : [];
        let changed = false;
        for (let index = 0; index < 2; index++) {
          if (sourceColor[index] !== undefined && nextColor[index] !== sourceColor[index]) {
            nextColor[index] = sourceColor[index];
            changed = true;
          }
        }
        if (changed) targetItem.Color = nextColor;
        return changed;
      }
      if (typeof sourceColor === "string" && targetColor !== sourceColor) {
        targetItem.Color = sourceColor;
        return true;
      }
      return false;
    };
    const togrutaColorSnapshots = new WeakMap();
    const readTogrutaColorSnapshot = character => {
      const front = getWornTogrutaItem(character, "HairFront", itemName);
      const back = getWornTogrutaItem(character, "HairBack", backItemName);
      return {
        frontName: front?.Asset?.Name || null,
        backName: back?.Asset?.Name || null,
        front: cloneTogrutaColor(front?.Color),
        back: cloneTogrutaColor(back?.Color)
      };
    };
    const sameTogrutaColor = (left, right) =>
      Array.isArray(left) && Array.isArray(right)
        ? left.length === right.length && left.every((value, index) => value === right[index])
        : left === right;
    const synchronizeChangedTogrutaColor = character => {
      const front = getWornTogrutaItem(character, "HairFront", itemName);
      const back = getWornTogrutaItem(character, "HairBack", backItemName);
      const current = readTogrutaColorSnapshot(character);
      const previous = togrutaColorSnapshots.get(character);
      if (!front || !back || !previous ||
          previous.frontName !== itemName || previous.backName !== backItemName) {
        togrutaColorSnapshots.set(character, current);
        return false;
      }

      let changed = false;
      if (Array.isArray(current.front) && Array.isArray(current.back) &&
          Array.isArray(previous.front) && Array.isArray(previous.back)) {
        const nextFront = current.front.slice();
        const nextBack = current.back.slice();
        const length = Math.max(current.front.length, current.back.length, 2);
        for (let index = 0; index < length; index++) {
          const frontChanged = current.front[index] !== previous.front[index];
          const backChanged = current.back[index] !== previous.back[index];
          if (frontChanged && !backChanged) {
            nextBack[index] = current.front[index];
            changed = true;
          } else if (backChanged && !frontChanged) {
            nextFront[index] = current.back[index];
            changed = true;
          }
        }
        if (changed) {
          front.Color = nextFront;
          back.Color = nextBack;
        }
      } else if (!sameTogrutaColor(current.front, previous.front) &&
                 sameTogrutaColor(current.back, previous.back)) {
        back.Color = cloneTogrutaColor(current.front);
        changed = true;
      } else if (!sameTogrutaColor(current.back, previous.back) &&
                 sameTogrutaColor(current.front, previous.front)) {
        front.Color = cloneTogrutaColor(current.back);
        changed = true;
      }
      togrutaColorSnapshots.set(character, readTogrutaColorSnapshot(character));
      return changed;
    };
    if (typeof window.CharacterLoadCanvas === "function" &&
        !window.__bcShitTogrutaColorHookInstalled) {
      const originalCharacterLoadCanvas = window.CharacterLoadCanvas;
      window.CharacterLoadCanvas = function (character, ...args) {
        if (character) synchronizeChangedTogrutaColor(character);
        return originalCharacterLoadCanvas.call(this, character, ...args);
      };
      window.__bcShitTogrutaColorHookInstalled = true;
      restores.push(() => {
        window.CharacterLoadCanvas = originalCharacterLoadCanvas;
        delete window.__bcShitTogrutaColorHookInstalled;
      });
    }
    const wearPairedAsset = (character, assetName, groupName) =>
      originalInventoryWear.call(window, character, assetName, groupName, null);
    const removePairedAsset = (character, groupName) =>
      originalInventoryRemove.call(window, character, groupName);
    const synchronizePair = (character, changedGroup, changedAssetName, removing, previousHairFrontColor) => {
      if (!character || pairingCharacters.has(character)) return;
      pairingCharacters.add(character);
      try {
        const frontName = getWornAssetName(character, "HairFront");
        const backName = getWornAssetName(character, "HairBack");

        if (changedGroup === "HairFront") {
          if (!removing && changedAssetName === itemName) {
            if (backName !== backItemName) {
              wearPairedAsset(character, backItemName, "HairBack");
            }
          } else if (backName === backItemName) {
            removePairedAsset(character, "HairBack");
          }
        } else if (changedGroup === "HairBack") {
          if (!removing && changedAssetName === backItemName) {
            if (frontName !== itemName) {
              wearPairedAsset(character, itemName, "HairFront");
            }
          } else if (frontName === itemName) {
            // Preserve the inherited hair color (now the Togruta Stripes color)
            // when falling back to native HairFront1.
            const togrutaFront = getWornTogrutaItem(character, "HairFront", itemName);
            const togrutaColors = togrutaFront?.Color;
            const hairColor = Array.isArray(togrutaColors) ? togrutaColors[1] : togrutaColors;
            wearPairedAsset(character, "HairFront1", "HairFront");
            const fallbackFront = getWornTogrutaItem(character, "HairFront", "HairFront1");
            if (fallbackFront && hairColor != null) {
              fallbackFront.Color = hairColor;
              if (typeof window.CharacterLoadCanvas === "function") {
                window.CharacterLoadCanvas(character);
              }
            }
          }
        }

        // When one half is newly equipped, use the already-worn half as the
        // source so the pair starts with matching Main and Stripes colors.
        const pairedFront = getWornTogrutaItem(character, "HairFront", itemName);
        const pairedBack = getWornTogrutaItem(character, "HairBack", backItemName);
        if (!removing && pairedFront && pairedBack) {
          const sourceItem = changedGroup === "HairBack" ? pairedBack : pairedFront;
          const targetItem = changedGroup === "HairBack" ? pairedFront : pairedBack;
          let colorsChanged = copyTogrutaColors(sourceItem, targetItem);
          // Togruta have a white Main layer and colored Stripes. Put the
          // previous native hair color on Stripes for both paired pieces.
          if ((changedGroup === "HairFront" || changedGroup === "HairBack") &&
              previousHairFrontColor != null) {
            for (const pairedItem of [pairedFront, pairedBack]) {
              if (Array.isArray(pairedItem.Color)) {
                const nextColor = pairedItem.Color.slice();
                if (nextColor[0] !== "#FFFFFF" || nextColor[1] !== previousHairFrontColor) {
                  nextColor[0] = "#FFFFFF";
                  nextColor[1] = previousHairFrontColor;
                  pairedItem.Color = nextColor;
                  colorsChanged = true;
                }
              } else if (typeof previousHairFrontColor === "string") {
                pairedItem.Color = ["#FFFFFF", previousHairFrontColor];
                colorsChanged = true;
              }
            }
          }
          if (colorsChanged && typeof window.CharacterLoadCanvas === "function") {
            togrutaColorSnapshots.set(character, readTogrutaColorSnapshot(character));
            window.CharacterLoadCanvas(character);
          } else {
            togrutaColorSnapshots.set(character, readTogrutaColorSnapshot(character));
          }
        } else {
          togrutaColorSnapshots.set(character, readTogrutaColorSnapshot(character));
        }
      } finally {
        pairingCharacters.delete(character);
      }
    };

    // The appearance editor can change groups through CharacterAppearanceSetItem
    // directly, bypassing InventoryWear/InventoryRemove. Hook this central
    // setter as well so manual editor selections trigger the pairing logic.
    if (typeof window.CharacterAppearanceSetItem === "function") {
      const originalCharacterAppearanceSetItem = window.CharacterAppearanceSetItem;
      window.CharacterAppearanceSetItem = function (character, group, asset, ...args) {
        const groupName = typeof group === "string" ? group : group?.Name;
        if (!character || pairingCharacters.has(character) ||
            (groupName !== "HairFront" && groupName !== "HairBack")) {
          return originalCharacterAppearanceSetItem.call(this, character, group, asset, ...args);
        }
        const previousAssetName = getWornAssetName(character, groupName);
        const previousFrontItem = character.Appearance?.find(entry =>
          entry?.Asset?.Group?.Name === "HairFront"
        ) || null;
        // Only inherit color from an already-worn native hairstyle.
        // WardrobeFastLoad passes the saved Togruta color array here too;
        // treating its first entry (white Main) as the old hair color would
        // overwrite the saved Stripes color while rebuilding the pair.
        const previousHairFrontColor = previousFrontItem &&
          previousFrontItem.Asset?.Name !== itemName
          ? cloneTogrutaColor(Array.isArray(previousFrontItem.Color)
            ? previousFrontItem.Color[0]
            : previousFrontItem.Color)
          : undefined;
        pairingCharacters.add(character);
        let result;
        try {
          result = originalCharacterAppearanceSetItem.call(this, character, group, asset, ...args);
        } finally {
          pairingCharacters.delete(character);
        }
        const nextAssetName = asset?.Name || null;
        const removing = nextAssetName == null;
        const changedAssetName = removing ? previousAssetName : nextAssetName;
        if (changedAssetName) {
          // CharacterAppearanceSetItem is also called from inside InventoryWear.
          // Pairing synchronously here re-enters InventoryWear before the outer
          // wear operation has finished and before its CharacterRefresh runs.
          // Defer the direct-appearance-editor path until the current update
          // stack has completed; the InventoryWear wrapper below still handles
          // ordinary inventory changes synchronously after their refresh.
          queueMicrotask(() => {
            synchronizePair(character, groupName, changedAssetName, removing, previousHairFrontColor);
          });
        }
        return result;
      };
      restores.push(() => {
        window.CharacterAppearanceSetItem = originalCharacterAppearanceSetItem;
      });
    }

    window.InventoryWear = function (character, assetName, groupName, ...args) {
      if (!character || pairingCharacters.has(character)) {
        return originalInventoryWear.call(this, character, assetName, groupName, ...args);
      }
      const previousFrontItem = character.Appearance?.find(entry =>
        entry?.Asset?.Group?.Name === "HairFront"
      ) || null;
      // Read the inherited color from the previously worn native hair,
      // never from args[0], which can be the Togruta's saved [Main, Stripes]
      // array during outfit restoration.
      const previousHairFrontColor = previousFrontItem &&
        previousFrontItem.Asset?.Name !== itemName
        ? cloneTogrutaColor(Array.isArray(previousFrontItem.Color)
          ? previousFrontItem.Color[0]
          : previousFrontItem.Color)
        : undefined;
      pairingCharacters.add(character);
      let result;
      try {
        result = originalInventoryWear.call(this, character, assetName, groupName, ...args);
      } finally {
        pairingCharacters.delete(character);
      }
      synchronizePair(character, groupName, assetName, false, previousHairFrontColor);
      return result;
    };

    window.InventoryRemove = function (character, groupName, ...args) {
      if (!character || pairingCharacters.has(character)) {
        return originalInventoryRemove.call(this, character, groupName, ...args);
      }
      const removedAssetName = getWornAssetName(character, groupName);
      pairingCharacters.add(character);
      let result;
      try {
        result = originalInventoryRemove.call(this, character, groupName, ...args);
      } finally {
        pairingCharacters.delete(character);
      }
      if ((groupName === "HairFront" && removedAssetName === itemName) ||
          (groupName === "HairBack" && removedAssetName === backItemName)) {
        synchronizePair(character, groupName, removedAssetName, true);
      }
      return result;
    };

    window.__bcShitTogrutaPairingInstalled = true;
    restores.push(() => {
      window.InventoryWear = originalInventoryWear;
      window.InventoryRemove = originalInventoryRemove;
      delete window.__bcShitTogrutaPairingInstalled;
    });
  }

  // Hypnosis triggers: supported hypnotic settings and equipping Fu start
  // the target NPC's native dialogue with the test intro.
  if (typeof window.DialogIntro === "function" &&
      typeof window.CharacterSetCurrent === "function" &&
      !window.__bcShitHypnoticVisorDialogueInstalled) {
    const originalHypnoticDialogIntro = window.DialogIntro;
    const originalHypnoticCharacterSetCurrent = window.CharacterSetCurrent;
    const hypnoticCharacterSetCurrentWithReleaseMessage = function (character, ...args) {
      const result = originalHypnoticCharacterSetCurrent.apply(this, [character, ...args]);
      const releaseMessage = character && hypnoticReleaseMessages.get(character);
      if (releaseMessage) {
        character.CurrentDialog = releaseMessage;
        hypnoticReleaseMessages.delete(character);
      }
      return result;
    };
    window.CharacterSetCurrent = hypnoticCharacterSetCurrentWithReleaseMessage;
    const originalHypnoticCharacterRefreshDialog =
      typeof window.CharacterRefreshDialog === "function"
        ? window.CharacterRefreshDialog
        : null;
    const hypnoticDialoguePending = new WeakSet();
    const hypnoticMindControlActive = new WeakSet();
    const hypnoticMindControlOriginalState = new WeakMap();
    const hypnoticCanTalkOriginalState = new WeakMap();
    const hypnoticConditionState = new WeakMap();
    const hypnoticDialogueCheckQueued = new WeakSet();
    const hypnoticDialogueDeferred = new WeakSet();

    const hypnoticReleaseMessages = new WeakMap();

    const normalizeHypnoticValue = value =>
      String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const readHypnoticPropertyValues = value => {
      const found = [];
      const seen = new WeakSet();
      const visit = entry => {
        if (typeof entry === "string" || typeof entry === "number") {
          found.push(normalizeHypnoticValue(entry));
          return;
        }
        if (!entry || typeof entry !== "object" || seen.has(entry)) return;
        seen.add(entry);
        if (Array.isArray(entry)) entry.forEach(visit);
        else Object.values(entry).forEach(visit);
      };
      visit(value);
      return found;
    };
    const hasHypnoticOption = (item, expected) => {
      const expectedValues = expected.map(normalizeHypnoticValue);
      const values = readHypnoticPropertyValues(item?.Property).filter(Boolean);
      if (expectedValues.some(option => values.includes(option))) return true;

      // R133 modular options may be stored as plain strings in the asset
      // definition, while the worn item stores only the selected index.
      // Resolve that index through the asset's live extended-item definition.
      const definitions = window.AssetFemale3DCGExtended;
      const assetName = item?.Asset?.Name;
      const normalizedAssetName = normalizeHypnoticValue(assetName);
      const definition = definitions?.[assetName] ||
        Object.entries(definitions || {}).find(([name]) =>
          normalizeHypnoticValue(name) === normalizedAssetName
        )?.[1];
      const rawModules = definition?.Modules;
      const modules = Array.isArray(rawModules)
        ? rawModules
        : rawModules && typeof rawModules === "object"
          ? Object.entries(rawModules).map(([key, module]) => ({
              ...module, Key: module?.Key || key
            }))
          : [];
      const property = item?.Property || {};
      const type = String(property.Type ?? "");
      const typeRecord = property.TypeRecord || {};

      for (const module of modules) {
        const key = String(module?.Key ?? "");
        const options = module?.Options;
        if (!key || !Array.isArray(options)) continue;

        let selected;
        if (Object.prototype.hasOwnProperty.call(typeRecord, key)) {
          selected = Number(typeRecord[key]);
        } else {
          const match = type.match(new RegExp(key + "(\\d+)"));
          if (match) selected = Number(match[1]);
        }
        if (!Number.isInteger(selected) || selected < 0) continue;

        const option = options[selected];
        const optionNames = typeof option === "string" || typeof option === "number"
          ? [normalizeHypnoticValue(option)]
          : [
              option?.Name, option?.Description, option?.Label,
              option?.Dialog, option?.Text, option?.Value
            ].map(normalizeHypnoticValue);

        // Modular option labels are localized in AssetStrings.csv rather than
        // necessarily being embedded in the option object. R133 uses keys in
        // the form Item<Group><Asset>NameOption<moduleKey><index>.
        const groupName = item?.Asset?.Group?.Name;
        if (groupName && assetName && typeof window.TextGet === "function") {
          const localizedKey = `Item${groupName}${assetName}Option${key}${selected}`;
          const localizedName = normalizeHypnoticValue(window.TextGet(localizedKey));
          if (localizedName && localizedName !== normalizeHypnoticValue(localizedKey)) {
            optionNames.push(localizedName);
          }
        }
        if (optionNames.some(name => expectedValues.includes(name))) return true;
      }
      return false;
    };
    const hasHypnoticConfiguration = character => {
      for (const item of character?.Appearance || []) {
        const assetName = normalizeHypnoticValue(item?.Asset?.Name);
        const rawGroup = item?.Asset?.Group;
        const groupName = normalizeHypnoticValue(rawGroup?.Name ?? rawGroup);
        const headOrEyes = ["head", "eyes", "mask", "itemhead", "itemeyes", "itemhood"].includes(groupName);
        const typeRecord = item?.Property?.TypeRecord || {};

        // Chip is a direct mind-control trigger whenever equipped.
        if (assetName === "chip" && groupName === "itemneck") return true;
        if (assetName === "hypnoticvisor" || assetName === "fu") return true;
        // CybertechMask stores its visor selection in TypeRecord.v.
        // In R133, v: 2 is the "Hypnosis Program" visor option.
        if (headOrEyes && assetName === "cybertechmask" && Number(typeRecord.v) === 2) return true;
        // Other Cybertech/gas-mask variants may expose their option labels through
        // the live R133 extended-item definition.
        if (headOrEyes && (assetName.includes("cybertech") || assetName.includes("gasmask")) &&
            hasHypnoticOption(item, ["Hypnosis Program", "HypnosisProgram"])) return true;
        // Smooth Latex Mask (DroneMask) activates hypnosis when its Eyes
        // module is set to "Open with Spirals". Crafted variants can expose
        // the selected module through TypeRecord, Type, or the resolved option
        // label, so use the shared option resolver as well as the known e2 index.
        if (assetName === "dronemask" &&
            (Number(typeRecord.e) === 2 ||
             hasHypnoticOption(item, ["Open with Spirals", "Spirals"]))) return true;
        // InteractiveVRHeadset activates hypnosis through its modular Background
        // option. Resolve the selected option by its actual label so crafted
        // variants are recognized even when their stored index differs.
        if (assetName === "interactivevrheadset" &&
            (Number(typeRecord.b) === 5 ||
             hasHypnoticOption(item, ["HypnoticSpiral", "Hypnotic Spiral"]))) return true;
        // TechnoHelmet1 activates hypnosis through its modular Visor option.
        // Use the option label as well as the standard R133 index for crafted items.
        if (assetName === "technohelmet1" &&
            (Number(typeRecord.v) === 5 ||
             hasHypnoticOption(item, ["Hypnotic Visor", "HypnoticVisor"]))) return true;
      }
      return false;
    };

    // Temporary, change-triggered diagnostics for the hypnosis trigger.
    // These logs observe the live game state; they do not alter detection or dialogue behavior.
    const hypnoticDebugSignatures = new WeakMap();
    const logHypnoticDebug = (character, stage, details) => {
      if (!character || typeof character !== "object") return;
      let stages = hypnoticDebugSignatures.get(character);
      if (!stages) {
        stages = new Map();
        hypnoticDebugSignatures.set(character, stages);
      }
      let signature;
      try {
        signature = JSON.stringify(details);
      } catch {
        signature = String(details);
      }
      if (stages.get(stage) === signature) return;
      stages.set(stage, signature);
      console.info("[BC-Shit Hypnosis Debug]", stage, details);
    };
    const getCybertechDebugItems = character =>
      (character?.Appearance || []).filter(item => {
        const name = normalizeHypnoticValue(item?.Asset?.Name);
        const group = normalizeHypnoticValue(item?.Asset?.Group?.Name ?? item?.Asset?.Group);
        return name.includes("cybertech") || name.includes("gasmask") ||
          name.includes("mask") && ["head", "eyes", "itemhead", "itemeyes", "itemhood"].includes(group);
      }).map(item => {
        const assetName = item?.Asset?.Name;
        const normalizedAssetName = normalizeHypnoticValue(assetName);
        const definitions = window.AssetFemale3DCGExtended;
        const definition = definitions?.[assetName] ||
          Object.entries(definitions || {}).find(([name]) =>
            normalizeHypnoticValue(name) === normalizedAssetName
          )?.[1];
        const rawModules = definition?.Modules;
        const modules = Array.isArray(rawModules)
          ? rawModules.map((module, index) => ({ ...module, Key: module?.Key ?? String(index) }))
          : rawModules && typeof rawModules === "object"
            ? Object.entries(rawModules).map(([key, module]) => ({
                ...module, Key: module?.Key ?? key
              }))
            : [];
        const property = item?.Property || {};
        const type = String(property.Type ?? "");
        const typeRecord = property.TypeRecord || {};
        return {
          assetName,
          assetGroup: item?.Asset?.Group?.Name ?? item?.Asset?.Group ?? null,
          groupName: item?.Asset?.Group?.Name ?? (typeof item?.Asset?.Group === "string" ? item.Asset.Group : null),
          extendedDefinitionKeys: Object.keys(definitions || {}).filter(name =>
            normalizeHypnoticValue(name).includes("cybertech") ||
            normalizeHypnoticValue(name).includes("gasmask") ||
            normalizeHypnoticValue(name).includes("mask")
          ),
          property: {
            Type: property.Type ?? null,
            TypeRecord: typeRecord,
            Color: property.Color ?? null,
            Effect: property.Effect ?? null
          },
          extendedDefinitionFound: !!definition,
          modules: modules.map(module => {
            const key = String(module?.Key ?? "");
            const options = Array.isArray(module?.Options) ? module.Options : [];
            let selectedIndex = null;
            if (Object.prototype.hasOwnProperty.call(typeRecord, key)) {
              selectedIndex = Number(typeRecord[key]);
            } else {
              const match = key ? type.match(new RegExp(key + "(\\d+)")) : null;
              if (match) selectedIndex = Number(match[1]);
            }
            return {
              key,
              name: module?.Name ?? null,
              selectedIndex,
              selectedOption: Number.isInteger(selectedIndex) ? options[selectedIndex] ?? null : null,
              options
            };
          })
        };
      });
    const logHypnoticCharacterState = (character, stage, extra = {}) => {
      logHypnoticDebug(character, stage, {
        characterName: character?.Name ?? null,
        isCurrentCharacter: window.CurrentCharacter === character,
        currentCharacterName: window.CurrentCharacter?.Name ?? null,
        currentScreen: window.CurrentScreen ?? null,
        dialogMenuMode: window.DialogMenuMode ?? null,
        hasHypnoticConfiguration: hasHypnoticConfiguration(character),
        cybertechItems: getCybertechDebugItems(character),
        ...extra
      });
    };

    const hypnoticCharacters = () => {
      const found = new Set();
      const add = character => {
        if (character && typeof character === "object" &&
            Array.isArray(character.Appearance)) found.add(character);
      };
      add(window.CharacterAppearanceSelection);
      add(window.CurrentCharacter);
      add(window.Player);
      for (const listName of ["PrivateCharacter", "ChatRoomCharacter"]) {
        const list = window[listName];
        if (Array.isArray(list)) list.forEach(add);
      }
      return found;
    };

    const openHypnoticDialogue = character => {
      // A Private Room NPC can finish loading during login and be scanned
      // after the game has already left its Login screen. Only allow that
      // NPC's automatic hypnosis dialogue in the Private Room itself, or
      // when the player deliberately edits that NPC in the Appearance screen.
      const isPrivateRoomCharacter =
        Array.isArray(window.PrivateCharacter) && window.PrivateCharacter.includes(character);
      if (window.CurrentScreen === "Login" ||
          (isPrivateRoomCharacter &&
           window.CurrentScreen !== "Private" &&
           window.CurrentScreen !== "Appearance") ||
          !character || character === window.Player ||
          hypnoticDialogueCheckQueued.has(character)) return;
      hypnoticDialogueCheckQueued.add(character);
      logHypnoticCharacterState(character, "dialogue-open-queued");
      queueMicrotask(() => {
        hypnoticDialogueCheckQueued.delete(character);
        if (!hasHypnoticConfiguration(character)) {
          logHypnoticCharacterState(character, "dialogue-open-aborted", {
            reason: "configuration-no-longer-active"
          });
          hypnoticConditionState.set(character, false);
          return;
        }

        // If the NPC is already selected inside an extended-item screen,
        // leave that screen through Bondage Club's canonical exit function.
        // DialogLeaveFocusItem performs the screen cleanup and lets Dialog
        // rebuild its menu; changing DialogMenuMode alone leaves stale focus
        // state behind and can strand the player in the item submenu.
        if (window.CurrentCharacter === character &&
            window.DialogMenuMode != null && window.DialogMenuMode !== "dialog" &&
            window.DialogFocusItem &&
            typeof window.DialogLeaveFocusItem === "function") {
          window.DialogLeaveFocusItem();
        }

        hypnoticDialoguePending.add(character);
        logHypnoticCharacterState(character, "before-character-set-current", {
          pendingIntro: true
        });
        originalHypnoticCharacterSetCurrent.call(window, character);
        logHypnoticCharacterState(character, "after-character-set-current", {
          pendingIntro: hypnoticDialoguePending.has(character)
        });
        if (window.CurrentCharacter === character) {
          if (window.DialogMenuMode !== "dialog" &&
              typeof window.DialogChangeMode === "function") {
            window.DialogChangeMode("dialog");
          }
          if (originalHypnoticCharacterRefreshDialog) {
            originalHypnoticCharacterRefreshDialog.call(window, character);
          }
          logHypnoticCharacterState(character, "after-dialog-refresh", {
            pendingIntro: hypnoticDialoguePending.has(character)
          });
        }
      });
    };

    // R133's Private Room item flow does not use ChatRoomPublishAction.
    // DialogProgress assigns the NPC's item-reaction text through:
    // DialogFind(C, itemName/RemoveItemName, groupName/RemoveGroupName).
    // Suppress only that exact item-change lookup for a hypnotized NPC; the
    // inventory operation itself has already completed and remains untouched.
    if (!window.__bcShitHypnoticItemDialogueInstalled &&
        typeof window.DialogFind === "function") {
      const originalHypnoticDialogFind = window.DialogFind;
      const silentHypnoticDialogFind = function (character, keyWord1, keyWord2, ...args) {
        const focusedGroupName = character?.FocusGroup?.Name;
        const wornItemName = focusedGroupName && window.InventoryGet
          ? window.InventoryGet(character, focusedGroupName)?.Asset?.Name
          : null;
        const isEquipOrSwapReaction =
          typeof keyWord1 === "string" &&
          typeof keyWord2 === "string" &&
          keyWord2 === focusedGroupName &&
          !!wornItemName &&
          keyWord1 === wornItemName;
        const isRemovalReaction =
          typeof keyWord1 === "string" &&
          typeof keyWord2 === "string" &&
          !!focusedGroupName &&
          keyWord2 === "Remove" + focusedGroupName &&
          keyWord1.startsWith("Remove");
        const isHypnotized =
          character && character !== window.Player &&
          (hypnoticMindControlActive.has(character) ||
           hypnoticConditionState.get(character) === true ||
           hasHypnoticConfiguration(character));
        if (isHypnotized && (isEquipOrSwapReaction || isRemovalReaction)) return "";
        return originalHypnoticDialogFind.call(this, character, keyWord1, keyWord2, ...args);
      };
      window.DialogFind = silentHypnoticDialogFind;
      window.__bcShitHypnoticItemDialogueInstalled = true;
      restores.push(() => {
        if (window.DialogFind === silentHypnoticDialogFind) {
          window.DialogFind = originalHypnoticDialogFind;
        }
        delete window.__bcShitHypnoticItemDialogueInstalled;
      });
    }

    // A hypnotized NPC is a silent, non-responsive blank state. Suppress
    // native action messages at the game's action publisher itself rather
    // than trying to time the inventory calls that may trigger them.
    if (!window.__bcShitHypnoticSilenceInstalled &&
        typeof window.ChatRoomPublishAction === "function") {
      const originalHypnoticChatRoomPublishAction = window.ChatRoomPublishAction;
      const silentChatRoomPublishAction = function (character, ...args) {
        if (character && character !== window.Player &&
            (hypnoticMindControlActive.has(character) ||
             hypnoticConditionState.get(character) === true ||
             hasHypnoticConfiguration(character))) {
          return true;
        }
        return originalHypnoticChatRoomPublishAction.call(this, character, ...args);
      };
      window.ChatRoomPublishAction = silentChatRoomPublishAction;
      window.__bcShitHypnoticSilenceInstalled = true;
      restores.push(() => {
        if (window.ChatRoomPublishAction === silentChatRoomPublishAction) {
          window.ChatRoomPublishAction = originalHypnoticChatRoomPublishAction;
        }
        delete window.__bcShitHypnoticSilenceInstalled;
      });
    }

    const checkHypnoticConfiguration = character => {
      if (!character || character === window.Player) return;
      const active = hasHypnoticConfiguration(character);
      const wasActive = hypnoticConditionState.get(character) === true;
      logHypnoticCharacterState(character, "configuration-scan", {
        active,
        wasActive
      });
      hypnoticConditionState.set(character, active);
      if (!active && (wasActive || hypnoticMindControlActive.has(character))) {
        deactivateHypnoticMindControl(character);
        logHypnoticCharacterState(character, "mind-control-deactivated");
      }
      if (active && !wasActive) {
        // A newly activated hypnosis setting must interrupt the editor too.
        // Finish the appearance editor through its native Ready handler; its
        // wrapper below opens the dialogue once the screen transition ends.
        if (window.CurrentScreen === "Appearance" &&
            window.CharacterAppearanceSelection === character &&
            typeof window.CharacterAppearanceReady === "function") {
          // Mark this newly activated configuration so the Ready wrapper
          // opens the hypnosis dialogue only for this transition.
          hypnoticDialogueDeferred.add(character);
          window.CharacterAppearanceReady(character);
        } else {
          openHypnoticDialogue(character);
        }
      }
    };

    // Seed existing state so merely opening an editor does not activate a
    // character whose hypnotic item was already configured before this script.
    for (const character of hypnoticCharacters()) {
      const active = hasHypnoticConfiguration(character);
      hypnoticConditionState.set(character, active);
      if (active) hypnoticMindControlActive.add(character);
    }

    // Pick one hypnosis reaction from the NPC's three strongest personality axes.
    // Trait values are signed: positive favors the first trait, negative the opposite.
    // Ties are resolved Dominant/Submissive > Frigid/Horny > Peaceful/Violent.
    const getHypnoticIntro = character => {
      const getTrait = name => {
        const value = Number(window.NPCTraitGet(character, name));
        return Number.isFinite(value) ? value : 0;
      };
      const axes = [
        { value: getTrait("Dominant"), priority: 3, positive: "Dominant", negative: "Submissive" },
        { value: getTrait("Frigid"), priority: 2, positive: "Frigid", negative: "Horny" },
        { value: getTrait("Peaceful"), priority: 1, positive: "Peaceful", negative: "Violent" }
      ];
      const strongest = axes.reduce((best, axis) => {
        if (!best || Math.abs(axis.value) > Math.abs(best.value) ||
            (Math.abs(axis.value) === Math.abs(best.value) && axis.priority > best.priority)) {
          return axis;
        }
        return best;
      }, null);
      // A zero-valued tie has no signed preference, so use the positive side
      // of the highest-priority axis as the deterministic default.
      const winningTrait = strongest.value < 0 ? strongest.negative : strongest.positive;

      const pronounItem = character?.Appearance?.find(item =>
        item?.Asset?.Group?.Name === "Pronouns" || item?.Asset?.Group === "Pronouns"
      );
      const pronounAsset = String(pronounItem?.Asset?.Name ?? "");
      const subjectSetting = String(
        character?.Pronouns?.Subject ?? character?.PronounSubject ??
        character?.Pronouns?.subject ?? ""
      ).trim();
      const isThey = /^they/i.test(pronounAsset) || /^they$/i.test(subjectSetting);
      const isHe = !isThey && (
        /^(He|Male)/i.test(pronounAsset) || /^he$/i.test(subjectSetting) ||
        (!pronounAsset && !subjectSetting &&
          (character?.AssetFamily === "Male3DCG" ||
           character?.Gender === "Male" || character?.Gender === "M"))
      );
      const pronouns = isThey
        ? { subject: "They", lower: "they", possessive: "their" }
        : isHe
          ? { subject: "He", lower: "he", possessive: "his" }
          : { subject: "She", lower: "she", possessive: "her" };

      const reactions = {
        Dominant: `(${pronouns.subject} ${isThey ? "try" : "tries"} to resist, but quickly ${isThey ? "fall" : "falls"} under the hypnosis's control anyway.)`,
        Submissive: `(${pronouns.subject} eagerly ${isThey ? "submit" : "submits"}, readily falling under the hypnosis's control.)`,
        Frigid: `Please, don't... (Despite ${pronouns.possessive} attempts to resist, ${pronouns.lower} ${isThey ? "quickly fall" : "quickly falls"} under the hypnosis's control.)`,
        Horny: `Oh god, yes... (Doesn't even resist as ${pronouns.lower} ${isThey ? "fall" : "falls"} under the hypnosis's control.)`,
        Violent: `(${pronouns.subject} ${isThey ? "thrash" : "thrashes"} against the hypnosis, but quickly ${isThey ? "fall" : "falls"} under its control anyway.)`,
        Peaceful: `(${pronouns.subject} ${isThey ? "quietly and peacefully submit" : "quietly and peacefully submits"} to the hypnosis's control.)`
      };
      return reactions[winningTrait] || reactions.Dominant;
    };

    const hypnoticMindControlStage = "BCShitMindControl";
    const hypnoticMindControlDialogEntries = [
      {
        Stage: hypnoticMindControlStage,
        Option: "Change your clothes.",
        Result: "...",
        NextStage: hypnoticMindControlStage,
        Function: "DialogBCShitHypnoticChangeClothes()",
        BCShitMindControl: true
      },
      {
        Stage: hypnoticMindControlStage,
        Option: "Change your pose.",
        Result: "...",
        NextStage: hypnoticMindControlStage,
        Function: "DialogBCShitHypnoticChangePose()",
        BCShitMindControl: true
      },
      {
        Stage: hypnoticMindControlStage,
        Option: "Go to bed.",
        Result: "...",
        NextStage: hypnoticMindControlStage,
        Function: "DialogBCShitHypnoticGoToBed()",
        Prerequisite: "DialogBCShitHypnoticCanGoToBed()",
        BCShitMindControl: true
      },
      {
        Stage: hypnoticMindControlStage,
        Option: "Come to my room.",
        Result: "...",
        NextStage: hypnoticMindControlStage,
        Function: "DialogBCShitHypnoticComeToRoom()",
        Prerequisite: "DialogBCShitHypnoticCanComeToRoom()",
        BCShitMindControl: true
      },
      {
        Stage: hypnoticMindControlStage,
        Option: "Leave my room.",
        Result: "...",
        NextStage: hypnoticMindControlStage,
        Function: "DialogBCShitHypnoticLeaveRoom()",
        Prerequisite: "DialogBCShitHypnoticCanLeaveRoom()",
        BCShitMindControl: true
      }
    ];
    const installHypnoticMindControlDialog = character => {
      if (!character || !Array.isArray(character.Dialog)) return;
      if (!hypnoticMindControlOriginalState.has(character)) {
        hypnoticMindControlOriginalState.set(character, {
          Dialog: character.Dialog,
          Stage: character.Stage
        });
      }
      const existing = character.Dialog.filter(entry => !entry?.BCShitMindControl);
      character.Dialog = existing.concat(hypnoticMindControlDialogEntries.map(entry => ({ ...entry })));
      character.Stage = hypnoticMindControlStage;

      // R133's DOM dialog menu can leave custom action buttons inert when the
      // selected NPC cannot talk (for example, while gagged). The old canvas
      // DialogClick hook does not cover these DOM button callbacks. Temporarily
      // make only this active mind-control dialog pass CanTalk checks, while
      // preserving the NPC's normal gag behavior everywhere else.
      if (!hypnoticCanTalkOriginalState.has(character) &&
          typeof character.CanTalk === "function") {
        let canTalk = true;
        try { canTalk = !!character.CanTalk(); } catch { canTalk = false; }
        if (!canTalk) {
          const hadOwnCanTalk = Object.prototype.hasOwnProperty.call(character, "CanTalk");
          const ownCanTalkDescriptor = hadOwnCanTalk
            ? Object.getOwnPropertyDescriptor(character, "CanTalk")
            : null;
          const originalCanTalk = character.CanTalk;
          try {
            Object.defineProperty(character, "CanTalk", {
              configurable: true,
              enumerable: ownCanTalkDescriptor?.enumerable ?? true,
              writable: true,
              value: function (...args) {
                if (window.CurrentCharacter === character &&
                    character.Stage === hypnoticMindControlStage) return true;
                return originalCanTalk.apply(this, args);
              }
            });
            hypnoticCanTalkOriginalState.set(character, {
              hadOwnCanTalk,
              ownCanTalkDescriptor
            });
          } catch (error) {
            console.warn("[BC-Shit Hypnosis] Could not enable gagged mind-control dialog actions.", error);
          }
        }
      }
    };
    const getHypnoticReturnPronouns = character => {
      const pronounItem = character?.Appearance?.find(item =>
        item?.Asset?.Group?.Name === "Pronouns" || item?.Asset?.Group === "Pronouns"
      );
      const pronounAsset = String(pronounItem?.Asset?.Name ?? "");
      const subjectSetting = String(
        character?.Pronouns?.Subject ?? character?.PronounSubject ??
        character?.Pronouns?.subject ?? ""
      ).trim();
      if (/^(He|Male)/i.test(pronounAsset) || /^he$/i.test(subjectSetting) ||
          (!pronounAsset && !subjectSetting &&
           (character?.AssetFamily === "Male3DCG" ||
            character?.Gender === "Male" || character?.Gender === "M"))) {
        return { subject: "he", possessive: "his" };
      }
      return { subject: "she", possessive: "her" };
    };
    const deactivateHypnoticMindControl = character => {
      if (!character) return;
      hypnoticMindControlActive.delete(character);
      const original = hypnoticMindControlOriginalState.get(character);
      if (original) {
        character.Dialog = original.Dialog;
        character.Stage = original.Stage;
        hypnoticMindControlOriginalState.delete(character);
      }
      const canTalkState = hypnoticCanTalkOriginalState.get(character);
      if (canTalkState) {
        if (canTalkState.hadOwnCanTalk) {
          Object.defineProperty(character, "CanTalk", canTalkState.ownCanTalkDescriptor);
        } else {
          delete character.CanTalk;
        }
        hypnoticCanTalkOriginalState.delete(character);
      }
      if (window.CurrentCharacter === character) {
        if (originalHypnoticCharacterRefreshDialog) {
          originalHypnoticCharacterRefreshDialog.call(window, character);
        }
        // Rebuild the DOM dialog menu after restoring the NPC's original
        // dialogue array and stage; refreshing the character alone can leave
        // the old custom hypnosis options visible in the currently open menu.
        if (originalHypnoticDialogChangeMode) {
          originalHypnoticDialogChangeMode.call(window, "dialog");
        }
      }
      const returnPronouns = getHypnoticReturnPronouns(character);
      const releaseMessage = `(The hypnosis is gone, and ${returnPronouns.subject} returns to ${returnPronouns.possessive} previous state.)`;
      if (window.CurrentCharacter === character) {
        character.CurrentDialog = releaseMessage;
      } else {
        hypnoticReleaseMessages.set(character, releaseMessage);
      }
    };
    const getHypnoticWaitIntro = character => {
      const pronounItem = character?.Appearance?.find(item =>
        item?.Asset?.Group?.Name === "Pronouns" || item?.Asset?.Group === "Pronouns"
      );
      const pronounAsset = String(pronounItem?.Asset?.Name ?? "");
      const subjectSetting = String(
        character?.Pronouns?.Subject ?? character?.PronounSubject ??
        character?.Pronouns?.subject ?? ""
      ).trim();
      const isThey = /^they/i.test(pronounAsset) || /^they$/i.test(subjectSetting);
      const isHe = !isThey && (
        /^(He|Male)/i.test(pronounAsset) || /^he$/i.test(subjectSetting) ||
        (!pronounAsset && !subjectSetting &&
          (character?.AssetFamily === "Male3DCG" ||
           character?.Gender === "Male" || character?.Gender === "M"))
      );
      const subject = isThey ? "They" : isHe ? "He" : "She";
      return `(${subject} waits patiently, silently, for instruction.)`;
    };
    const isHypnoticPrivateRoom = () =>
      window.CurrentModule === "Room" && window.CurrentScreen === "Private";
    const canHypnoticNpcGoToBed = character => !!(
      isHypnoticPrivateRoom() && character && !character.PrivateBed &&
      typeof window.PrivateBedActive === "function" && window.PrivateBedActive() &&
      typeof window.PrivateBedCount === "function" && window.PrivateBedCount() <= 3
    );
    const canHypnoticNpcComeToRoom = character => {
      if (!character || isHypnoticPrivateRoom() ||
          !Array.isArray(window.PrivateCharacter) ||
          window.PrivateCharacter.includes(character)) return false;
      if (typeof window.LogQuery === "function" &&
          !window.LogQuery("RentRoom", "PrivateRoom")) return false;
      if (Number.isFinite(Number(window.PrivateCharacterMax)) &&
          window.PrivateCharacter.length >= Number(window.PrivateCharacterMax)) return false;
      return true;
    };
    const canHypnoticNpcLeaveRoom = character =>
      !!(isHypnoticPrivateRoom() && character &&
         Array.isArray(window.PrivateCharacter) &&
         window.PrivateCharacter.includes(character));
    let hypnoticPoseMenu = null;
    let hypnoticPoseMenuTarget = null;
    const closeHypnoticPoseMenu = (resumeDialogue = true) => {
      const target = hypnoticPoseMenuTarget;
      hypnoticPoseMenuTarget = null;
      if (hypnoticPoseMenu) hypnoticPoseMenu.remove();
      hypnoticPoseMenu = null;
      if (resumeDialogue && target && typeof window.CharacterSetCurrent === "function") {
        window.CharacterSetCurrent(target);
      }
    };
    const openHypnoticPoseMenu = character => {
      if (!character || !Array.isArray(window.PoseFemale3DCG)) return;
      if (typeof window.DialogLeave === "function") window.DialogLeave();
      const allowedTransient = Array.isArray(character.AllowedActivePose)
        ? character.AllowedActivePose
        : [];
      const specialFullBodyPoses = new Set(["AllFours", "Hogtied"]);
      const poses = window.PoseFemale3DCG.filter(pose =>
        pose && pose.Category &&
        (pose.AllowMenu ||
         (pose.AllowMenuTransient && allowedTransient.includes(pose.Name)) ||
         (pose.Category === "BodyFull" && specialFullBodyPoses.has(pose.Name)))
      );
      if (!poses.length) {
        window.alert("No poses are available for this character.");
        window.CharacterSetCurrent?.(character);
        return;
      }
      const categories = [];
      for (const pose of poses) {
        let group = categories.find(entry => entry.name === pose.Category);
        if (!group) {
          group = { name: pose.Category, poses: [] };
          categories.push(group);
        }
        group.poses.push(pose);
      }
      const overlay = document.createElement("div");
      overlay.id = "bc-shit-hypnotic-pose-menu";
      Object.assign(overlay.style, {
        position: "fixed", inset: "0", zIndex: "1000000",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "20px", boxSizing: "border-box",
        background: "rgba(0,0,0,.78)"
      });
      const panel = document.createElement("div");
      Object.assign(panel.style, {
        width: "min(900px, 96vw)", maxHeight: "88vh", overflowY: "auto",
        padding: "18px", boxSizing: "border-box", borderRadius: "10px",
        background: "#222", color: "#fff", border: "2px solid #aaa",
        fontFamily: "Arial, sans-serif"
      });
      const header = document.createElement("div");
      Object.assign(header.style, {
        display: "flex", justifyContent: "space-between", alignItems: "center",
        gap: "12px", marginBottom: "14px", fontSize: "20px", fontWeight: "bold"
      });
      const heading = document.createElement("span");
      heading.textContent = "Change Pose";
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = "×";
      Object.assign(close.style, { fontSize: "26px", width: "42px", height: "42px", cursor: "pointer" });
      close.addEventListener("click", () => closeHypnoticPoseMenu(true));
      header.append(heading, close);
      panel.appendChild(header);
      for (const category of categories) {
        const section = document.createElement("section");
        section.style.marginBottom = "16px";
        const title = document.createElement("div");
        title.textContent = category.name;
        Object.assign(title.style, { fontSize: "15px", fontWeight: "bold", margin: "8px 0" });
        const grid = document.createElement("div");
        Object.assign(grid.style, {
          display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))",
          gap: "8px"
        });
        for (const pose of category.poses) {
          const active = Array.isArray(character.ActivePose)
            ? character.ActivePose.includes(pose.Name)
            : character.ActivePose === pose.Name;
          const canChange = typeof character.CanChangeToPose === "function"
            ? character.CanChangeToPose(pose.Name)
            : true;
          const button = document.createElement("button");
          button.type = "button";
          button.disabled = !canChange;
          button.title = pose.Name;
          Object.assign(button.style, {
            minHeight: "100px", padding: "7px", cursor: canChange ? "pointer" : "not-allowed",
            opacity: canChange ? "1" : ".45",
            color: "#fff", background: active ? "#754a77" : "#444",
            border: active ? "2px solid #e5a8ed" : "1px solid #888",
            borderRadius: "6px", display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", gap: "5px"
          });
          const icon = document.createElement("img");
          icon.src = pose.Name === "Hogtied"
            ? "https://cdn.jsdelivr.net/gh/darthswimfoot/BC-Shit@00a7a1ca110e4d7395db0c46666ea1dc7918e725/sprites/hogtiepose.png"
            : "Icons/Poses/" + pose.Name + ".png";
          icon.alt = "";
          Object.assign(icon.style, { width: "64px", height: "64px", objectFit: "contain" });
          icon.onerror = () => { icon.style.display = "none"; };
          const label = document.createElement("span");
          label.textContent = pose.Name;
          label.style.fontSize = "11px";
          button.append(icon, label);
          button.addEventListener("click", () => {
            try {
              if (typeof window.PoseSetActive === "function") window.PoseSetActive(character, pose.Name);
              else if (typeof window.CharacterSetActivePose === "function") window.CharacterSetActivePose(character, pose.Name);
              else throw new Error("Pose setter unavailable");
              character.MustDraw = true;
              if (typeof window.CharacterRefresh === "function") window.CharacterRefresh(character, false);
              if (Array.isArray(window.PrivateCharacter) && window.PrivateCharacter.includes(character) &&
                  typeof window.ServerPrivateCharacterSync === "function") {
                window.ServerPrivateCharacterSync();
              }
            } catch (error) {
              window.alert("Could not change this character's pose.");
            }
            closeHypnoticPoseMenu(true);
          });
          grid.appendChild(button);
        }
        section.append(title, grid);
        panel.appendChild(section);
      }
      overlay.appendChild(panel);
      overlay.addEventListener("click", event => {
        if (event.target === overlay) closeHypnoticPoseMenu(true);
      });
      hypnoticPoseMenu = overlay;
      hypnoticPoseMenuTarget = character;
      document.body.appendChild(overlay);
    };
    const originalMindControlGlobals = new Map();
    const installMindControlGlobal = (name, fn) => {
      originalMindControlGlobals.set(name, {
        hadOwn: Object.prototype.hasOwnProperty.call(window, name),
        value: window[name]
      });
      window[name] = fn;
    };
    installMindControlGlobal("DialogBCShitHypnoticCanGoToBed", () =>
      canHypnoticNpcGoToBed(window.CurrentCharacter)
    );
    installMindControlGlobal("DialogBCShitHypnoticCanComeToRoom", () =>
      canHypnoticNpcComeToRoom(window.CurrentCharacter)
    );
    installMindControlGlobal("DialogBCShitHypnoticCanLeaveRoom", () =>
      canHypnoticNpcLeaveRoom(window.CurrentCharacter)
    );
    installMindControlGlobal("DialogBCShitHypnoticChangeClothes", () => {
      const character = window.CurrentCharacter;
      if (!character || character.ID === 0) return;
      if (typeof window.__bcShitRequestNpcDress === "function") {
        window.__bcShitRequestNpcDress(character);
        return;
      }
      if (typeof window.CharacterAppearanceLoadCharacter !== "function") return;
      if (typeof window.DialogLeave === "function") window.DialogLeave();
      window.PrivateCharacterNewClothes = character;
      const previousClothingOnly = window.__bcShitNpcClothingOnly;
      window.__bcShitNpcClothingOnly = true;
      try {
        window.CharacterAppearanceLoadCharacter(character);
      } finally {
        if (previousClothingOnly === undefined) delete window.__bcShitNpcClothingOnly;
        else window.__bcShitNpcClothingOnly = previousClothingOnly;
      }
    });
    installMindControlGlobal("DialogBCShitHypnoticChangePose", () =>
      openHypnoticPoseMenu(window.CurrentCharacter)
    );
    installMindControlGlobal("DialogBCShitHypnoticGoToBed", () => {
      const character = window.CurrentCharacter;
      if (!canHypnoticNpcGoToBed(character) || typeof window.PrivateEnterBed !== "function") return;
      window.PrivateEnterBed();
      character.PrivateBed = true;
      if (typeof window.CharacterRefresh === "function") window.CharacterRefresh(character, false);
      if (typeof window.ServerPrivateCharacterSync === "function") window.ServerPrivateCharacterSync();
      if (typeof window.DialogLeave === "function") window.DialogLeave();
    });
    installMindControlGlobal("DialogBCShitHypnoticLeaveRoom", () => {
      const character = window.CurrentCharacter;
      if (!canHypnoticNpcLeaveRoom(character)) return;
      const characterName = character.Name || character.AccountName || "this NPC";
      if (!window.confirm(`Are you sure you want ${characterName} to leave your Private Room?`)) return;
      const index = window.PrivateCharacter.indexOf(character);
      if (index < 0) return;
      if (typeof window.DialogLeave === "function") window.DialogLeave();
      window.PrivateCharacter.splice(index, 1);
      character.PrivateBed = false;
      if (typeof window.CharacterRefresh === "function") {
        window.CharacterRefresh(character, false);
      }
      if (typeof window.ServerPrivateCharacterSync === "function") {
        window.ServerPrivateCharacterSync();
      }
    });
    installMindControlGlobal("DialogBCShitHypnoticComeToRoom", () => {
      const character = window.CurrentCharacter;
      if (!canHypnoticNpcComeToRoom(character)) return;
      if (typeof window.__bcShitRequestRecruit !== "function") {
        window.alert("The Private Room recruitment function is unavailable.");
        return;
      }
      if (!window.__bcShitRequestRecruit(character)) return;
      const accountName = character.AccountName;
      // Close the dialogue first, then remove this NPC from the actual room
      // roster as well as the global character cache. The pending recruitment
      // retains its own object reference for PrivateLoad.
      if (typeof window.DialogLeave === "function") window.DialogLeave();
      if (accountName && typeof window.CharacterDelete === "function") {
        window.CharacterDelete(accountName);
      }
      for (const listName of ["ChatRoomCharacter", "Character"]) {
        const list = window[listName];
        if (!Array.isArray(list)) continue;
        for (let i = list.length - 1; i >= 0; i--) {
          if (list[i] === character) list.splice(i, 1);
        }
      }
      if (typeof window.CommonSetScreen === "function") {
        window.CommonSetScreen("Room", "Private");
      } else {
        window.alert("NPC recruitment was queued, but the Private Room screen could not be opened.");
      }
    });
    // R133 calls DialogIntro() with no arguments from CharacterSetCurrent;
    // the target is already available as window.CurrentCharacter.
    window.DialogIntro = function (...args) {
      const character = args[0] || window.CurrentCharacter;
      if (character && hasHypnoticConfiguration(character)) {
        hypnoticMindControlActive.add(character);
      }
      if (character && hypnoticMindControlActive.has(character)) {
        installHypnoticMindControlDialog(character);
        if (hypnoticDialoguePending.has(character)) {
          logHypnoticCharacterState(character, "dialog-intro-intercepted", {
            args,
            pendingIntro: true
          });
          hypnoticDialoguePending.delete(character);
          return getHypnoticIntro(character);
        }
        logHypnoticCharacterState(character, "dialog-intro-mind-control", {
          pendingIntro: false,
          args
        });
        return getHypnoticWaitIntro(character);
      }
      if (character && hypnoticDialoguePending.has(character)) {
        hypnoticDialoguePending.delete(character);
        return getHypnoticIntro(character);
      }
      if (character) {
        logHypnoticCharacterState(character, "dialog-intro-normal", {
          pendingIntro: false,
          args
        });
      }
      return originalHypnoticDialogIntro.apply(this, args);
    };

    // Equipping items and the appearance editor's target setter are observed
    // directly. Extended-option controls can mutate Property without passing
    // the character to a setter, so re-scan the selected NPC after UI clicks.
    const hypnoticHookNames = [
      "InventoryWear",
      "CharacterAppearanceSetItem",
      "InventoryItemSetProperty",
      "CharacterAppearanceSetProperty"
    ];
    const hypnoticOriginalHooks = new Map();
    for (const hookName of hypnoticHookNames) {
      const original = window[hookName];
      if (typeof original !== "function") continue;
      hypnoticOriginalHooks.set(hookName, original);
      window[hookName] = function (...args) {
        const result = original.apply(this, args);
        const character = args.find(arg =>
          arg && typeof arg === "object" && Array.isArray(arg.Appearance)
        ) || window.CharacterAppearanceSelection || window.CurrentCharacter;
        if (character) checkHypnoticConfiguration(character);
        return result;
      };
    }

    const originalHypnoticDialogChangeMode =
      typeof window.DialogChangeMode === "function" ? window.DialogChangeMode : null;
    const originalHypnoticDialogLeave =
      typeof window.DialogLeave === "function" ? window.DialogLeave : null;
    const resumeDeferredHypnoticDialogue = character => {
      if (!character || !hypnoticDialogueDeferred.has(character)) return;
      hypnoticDialogueDeferred.delete(character);
      setTimeout(() => {
        if (hasHypnoticConfiguration(character)) {
          hypnoticConditionState.set(character, true);
          openHypnoticDialogue(character);
        } else {
          hypnoticConditionState.set(character, false);
        }
      }, 0);
    };
    if (originalHypnoticDialogChangeMode) {
      window.DialogChangeMode = function (mode, ...args) {
        const character = window.CurrentCharacter;
        if (character) {
          logHypnoticCharacterState(character, "dialog-change-mode-before", { requestedMode: mode });
        }
        const result = originalHypnoticDialogChangeMode.apply(this, [mode, ...args]);
        if (character) {
          logHypnoticCharacterState(character, "dialog-change-mode-after", { requestedMode: mode });
        }
        // ModularItemSetType exits through DialogLeaveFocusItem, which
        // returns the menu to "items" rather than "dialog" in R133.
        if (mode === "items" || mode === "dialog") {
          resumeDeferredHypnoticDialogue(character);
        }
        return result;
      };
    }
    if (originalHypnoticDialogLeave) {
      window.DialogLeave = function (...args) {
        const character = window.CurrentCharacter;
        const result = originalHypnoticDialogLeave.apply(this, args);
        resumeDeferredHypnoticDialogue(character);
        return result;
      };
    }

    const originalHypnoticAppearanceReady =
      typeof window.CharacterAppearanceReady === "function"
        ? window.CharacterAppearanceReady
        : null;
    const originalHypnoticAppearanceExit =
      typeof window.CharacterAppearanceExit === "function"
        ? window.CharacterAppearanceExit
        : null;
    if (originalHypnoticAppearanceReady) {
      window.CharacterAppearanceReady = function (character, ...args) {
        // R133's editor may invoke this without forwarding its selected NPC.
        // Capture the selection before the native function changes screens.
        const target = character || window.CharacterAppearanceSelection || window.CurrentCharacter;
        const result = originalHypnoticAppearanceReady.apply(this, [character, ...args]);
        if (target && hypnoticDialogueDeferred.has(target)) {
          hypnoticDialogueDeferred.delete(target);
          // Let the native appearance transition finish before opening the
          // dialogue; a microtask can run while the editor is still active.
          setTimeout(() => {
            if (hasHypnoticConfiguration(target)) {
              hypnoticConditionState.set(target, true);
              openHypnoticDialogue(target);
            } else {
              hypnoticConditionState.set(target, false);
            }
          }, 50);
        }
        return result;
      };
    }
    if (originalHypnoticAppearanceExit) {
      window.CharacterAppearanceExit = function (character, ...args) {
        const target = character || window.CharacterAppearanceSelection || window.CurrentCharacter;
        const result = originalHypnoticAppearanceExit.apply(this, [character, ...args]);
        if (target && window.__bcShitNpcClothingOnlyCharacter === target) {
          delete window.__bcShitNpcClothingOnlyCharacter;
        }
        if (target && hypnoticDialogueDeferred.has(target)) {
          hypnoticDialogueDeferred.delete(target);
          hypnoticConditionState.set(target, hasHypnoticConfiguration(target));
        }
        return result;
      };
    }

    const scanHypnoticCharacters = () => {
      for (const character of hypnoticCharacters()) checkHypnoticConfiguration(character);
    };
    const hypnoticAppearanceClick = () => {
      // The extended item menu applies its selected property during the click
      // handler; defer until that handler has completed.
      setTimeout(scanHypnoticCharacters, 0);
    };
    document.addEventListener("click", hypnoticAppearanceClick, true);

    // R133's extended-item controls can update character data without calling
    // the legacy setters or producing a bubbling DOM click. Poll the active
    // appearance targets so those direct mutations are detected as well.
    const hypnoticPollId = setInterval(scanHypnoticCharacters, 250);

    window.__bcShitHypnoticVisorDialogueInstalled = true;
    window.__bcShitHypnoticMindControlInstalled = true;
    restores.push(() => {
      closeHypnoticPoseMenu(false);
      for (const [name, original] of originalMindControlGlobals) {
        if (original.hadOwn) window[name] = original.value;
        else delete window[name];
      }
      document.removeEventListener("click", hypnoticAppearanceClick, true);
      clearInterval(hypnoticPollId);
      window.DialogIntro = originalHypnoticDialogIntro;
      if (window.CharacterSetCurrent === hypnoticCharacterSetCurrentWithReleaseMessage) {
        window.CharacterSetCurrent = originalHypnoticCharacterSetCurrent;
      }
      if (originalHypnoticDialogChangeMode) {
        window.DialogChangeMode = originalHypnoticDialogChangeMode;
      }
      if (originalHypnoticDialogLeave) {
        window.DialogLeave = originalHypnoticDialogLeave;
      }
      if (originalHypnoticAppearanceReady) {
        window.CharacterAppearanceReady = originalHypnoticAppearanceReady;
      }
      if (originalHypnoticAppearanceExit) {
        window.CharacterAppearanceExit = originalHypnoticAppearanceExit;
      }
      if (originalHypnoticCharacterRefreshDialog) {
        window.CharacterRefreshDialog = originalHypnoticCharacterRefreshDialog;
      }
      for (const [hookName, original] of hypnoticOriginalHooks) {
        window[hookName] = original;
      }
      delete window.__bcShitHypnoticVisorDialogueInstalled;
      delete window.__bcShitHypnoticMindControlInstalled;
    });
  }

  // Treat the Togruta front and back pieces as one visual unit. If a worn
  // restraint hides either hair group, hide the matching Togruta piece too.
  // Other hair assets retain the game's normal visibility behavior.
  if (typeof window.CharacterAppearanceVisible === "function" &&
      !window.__bcShitTogrutaVisibilityInstalled) {
    const originalCharacterAppearanceVisible = window.CharacterAppearanceVisible;
    window.CharacterAppearanceVisible = function (character, assetName, groupName, recursive = true) {
      const isTogrutaFront = groupName === "HairFront" && assetName === itemName;
      const isTogrutaBack = groupName === "HairBack" && assetName === backItemName;
      if (!isTogrutaFront && !isTogrutaBack) {
        return originalCharacterAppearanceVisible.call(this, character, assetName, groupName, recursive);
      }
      if (!originalCharacterAppearanceVisible.call(this, character, assetName, groupName, recursive)) {
        return false;
      }
      const pairedAssetName = isTogrutaFront ? backItemName : itemName;
      const pairedGroupName = isTogrutaFront ? "HairBack" : "HairFront";
      return originalCharacterAppearanceVisible.call(
        this, character, pairedAssetName, pairedGroupName, recursive
      );
    };
    window.__bcShitTogrutaVisibilityInstalled = true;
  }

  // Rebuild existing character canvases after the assets and texture redirects
  // are registered. Newly added assets do not necessarily invalidate a canvas
  // that was already built before the custom texture became available.
  if (window.Player) window.Player.MustDraw = true;
  if (typeof window.CharacterLoadCanvasAll === "function") {
    try {
      window.CharacterLoadCanvasAll();
    } catch (error) {
      void 0;
    }
  }

  // Request foreground ordering for the custom back lekku where supported by the game renderer.
  // HairBack assets normally draw behind other groups; these metadata values signal highest priority to compatible renderers.
  // A full renderer override is deliberately avoided so normal character rendering stays stable.
  // Experimental NPC body-customization hook:
  // AppearanceLoad filters the editor list by AllowCustomize, while group
  // permissions also depend on Clothing. Temporarily enable both flags for
  // every appearance group of the selected NPC while the editor initializes.
  // The editor keeps the resulting group list/permissions for this session;
  // restore shared asset metadata immediately after initialization.
  let bodyEditHookInstalled = false;
  if (
    typeof window.AppearanceLoad === "function" &&
    !window.__bcShitNpcBodyEditInstalled
  ) {
    const originalAppearanceLoad = window.AppearanceLoad;
    window.AppearanceLoad = function (...args) {
      const target = window.CharacterAppearanceSelection || window.Player;
      if (window.__bcShitNpcClothingOnly ||
          !target || target.ID === 0 || !Array.isArray(window.AssetGroup)) {
        return originalAppearanceLoad.apply(this, args);
      }

      const changed = [];
      for (const assetGroup of window.AssetGroup) {
        if (
          assetGroup &&
          assetGroup.Family === target.AssetFamily &&
          assetGroup.Category === "Appearance"
        ) {
          changed.push({
            group: assetGroup,
            hadOwnClothing: Object.prototype.hasOwnProperty.call(assetGroup, "Clothing"),
            clothing: assetGroup.Clothing,
            hadOwnAllowCustomize: Object.prototype.hasOwnProperty.call(assetGroup, "AllowCustomize"),
            allowCustomize: assetGroup.AllowCustomize
          });
          assetGroup.Clothing = true;
          assetGroup.AllowCustomize = true;
        }
      }

      try {
        return originalAppearanceLoad.apply(this, args);
      } finally {
        for (const entry of changed) {
          if (entry.hadOwnClothing) entry.group.Clothing = entry.clothing;
          else delete entry.group.Clothing;
          if (entry.hadOwnAllowCustomize) entry.group.AllowCustomize = entry.allowCustomize;
          else delete entry.group.AllowCustomize;
        }
      }
    };

    window.__bcShitNpcBodyEditInstalled = true;
    window.__restoreBCShitNpcBodyEdit = () => {
      window.AppearanceLoad = originalAppearanceLoad;
      delete window.__bcShitNpcBodyEditInstalled;
      delete window.__restoreBCShitNpcBodyEdit;
      void 0;
    };
    bodyEditHookInstalled = true;
  }

  // NPC appearance groups are still rejected by WardrobeGroupAccessible
  // after AppearanceLoad restores shared AssetGroup metadata. Override this
  // runtime access check for the selected NPC, leaving player permissions intact.
  let npcBodyAccessHookInstalled = false;
  if (
    typeof window.WardrobeGroupAccessible === "function" &&
    !window.__bcShitNpcBodyAccessInstalled
  ) {
    const originalWardrobeGroupAccessible = window.WardrobeGroupAccessible;
    window.WardrobeGroupAccessible = function (character, assetGroup, options) {
      const target = window.CharacterAppearanceSelection;
      if (
        target &&
        target.ID !== 0 &&
        character === target &&
        assetGroup &&
        assetGroup.Category === "Appearance" &&
        window.__bcShitNpcClothingOnlyCharacter !== target
      ) return true;
      return originalWardrobeGroupAccessible.call(this, character, assetGroup, options);
    };
    window.__bcShitNpcBodyAccessInstalled = true;
    window.__restoreBCShitNpcBodyAccess = () => {
      window.WardrobeGroupAccessible = originalWardrobeGroupAccessible;
      delete window.__bcShitNpcBodyAccessInstalled;
      delete window.__restoreBCShitNpcBodyAccess;
      void 0;
    };
    npcBodyAccessHookInstalled = true;
  }

  // Add Dress and Rename controls to Private Room NPC cards.
  // Renames are local to this browser/account and do not alter the game's
  // canonical NPC definitions or the clothing save path.
  let npcDressButtonInstalled = false;
  if (
    typeof window.PrivateDrawCharacter === "function" &&
    typeof window.PrivateClick === "function" &&
    typeof window.CharacterAppearanceLoadCharacter === "function" &&
    !window.__bcShitNpcDressButtonInstalled
  ) {
    const originalPrivateDrawCharacter = window.PrivateDrawCharacter;
    const originalPrivateClick = window.PrivateClick;
    const storagePrefix = "BCShitNpcName:" + String(window.Player?.MemberNumber ?? "local") + ":";
    const npcKey = npc => storagePrefix + String(npc.ID) + ":" + String(npc.AccountName || npc.Name || "");
    const originalNames = new WeakMap();
    const storedNameFor = npc => {
      if (!npc || !Number.isFinite(Number(npc.ID))) return null;
      const original = originalNames.get(npc) || npc.Name;
      const key = storagePrefix + String(npc.ID) + ":" + String(npc.AccountName || original || "");
      try { return window.localStorage.getItem(key); }
      catch (error) { void 0; return null; }
    };
    const applyNpcName = npc => {
      if (!npc) return;
      if (!originalNames.has(npc)) originalNames.set(npc, npc.Name);
      const saved = storedNameFor(npc);
      if (saved && npc.Name !== saved) npc.Name = saved;
    };
    const cardPositions = () => {
      if (!Array.isArray(window.PrivateCharacter)) return [];
      const offset = Number(window.PrivateCharacterOffset) || 0;
      let x = 1000 - ((window.PrivateCharacter.length - offset) * 250);
      if (x < 0) x = 0;
      const cards = [];
      for (let index = offset; index < window.PrivateCharacter.length && index < offset + 4; index++) {
        const npc = window.PrivateCharacter[index];
        if (!npc || index === 0) continue;
        cards.push({ npc, dressX: x + (index - offset) * 470 + 345 });
      }
      return cards;
    };
    const renameNpc = npc => {
      applyNpcName(npc);
      const entered = window.prompt("Rename NPC (leave blank to restore original name):", npc.Name || "");
      if (entered === null) return;
      const name = entered.trim();
      if (name.length > 60) {
        window.alert("Please use a name of 60 characters or fewer.");
        return;
      }
      const original = originalNames.get(npc) || npc.Name;
      const key = storagePrefix + String(npc.ID) + ":" + String(npc.AccountName || original || "");
      try {
        if (name) window.localStorage.setItem(key, name);
        else window.localStorage.removeItem(key);
      } catch (error) {
        void 0;
        window.alert("Name changed for this session, but browser storage was unavailable.");
      }
      npc.Name = name || original;
      npc.MustDraw = true;
      if (typeof window.CharacterRefresh === "function") {
        try { window.CharacterRefresh(npc, false); }
        catch (error) { void 0; }
      }
    };

    const slaveCollarFor = npc => {
      const neck = npc?.Appearance?.find(item => item?.Asset?.Group?.Name === "ItemNeck");
      return neck && /slave.?collar/i.test(String(neck.Asset?.Name || "")) ? neck : null;
    };
    const removeSlaveCollar = npc => {
      if (!slaveCollarFor(npc)) return;
      if (!window.confirm("Remove this NPC's slave collar without disowning them?")) return;
      if (typeof window.InventoryRemove !== "function") {
        window.alert("Inventory removal is not available on this screen.");
        return;
      }
      window.InventoryRemove(npc, "ItemNeck", false);
      if (typeof window.CharacterRefresh === "function") window.CharacterRefresh(npc, false);
      npc.MustDraw = true;
      if (slaveCollarFor(npc)) window.alert("The game restored the slave collar; removal did not persist.");
    };

    const makeNpcSlave = npc => {
      if (npc.IsOwnedByPlayer?.() || npc.Owner === window.Player?.Name) return;
      if (npc.IsOwned?.() && !npc.IsOwnedByPlayer?.()) {
        window.alert("This NPC is already owned by someone else.");
        return;
      }
      if (!window.confirm("Make " + npc.Name + " your slave? This changes their actual Private Room ownership.")) return;
      if (typeof window.NPCEventAdd !== "function" || typeof window.ServerPrivateCharacterSync !== "function") {
        window.alert("The game's NPC ownership/save functions are unavailable.");
        return;
      }
      window.NPCEventAdd(npc, "NPCCollaring", window.CurrentTime || Date.now());
      npc.Owner = window.Player.Name;
      npc.Love = 100;
      npc.AllowItem = true;
      npc.MustDraw = true;
      window.ServerPrivateCharacterSync();
    };
    const editNpcTraits = npc => {
      if (!Array.isArray(npc.Trait) || typeof window.NPCTraitSet !== "function" ||
          typeof window.NPCTraitGet !== "function" || typeof window.ServerPrivateCharacterSync !== "function") {
        window.alert("The game's NPC trait editor/save functions are unavailable.");
        return;
      }
      // Positive values favor the first name, negative values favor its opposite.
      // Dominant is positive; Submissive is negative, as in the game's trait system.
      const axes = [
        ["Peaceful", "Violent"],
        ["Frigid", "Horny"],
        ["Wise", "Dumb"],
        ["Playful", "Serious"],
        ["Dominant", "Submissive"]
      ];
      const changes = [];
      for (const [positive, negative] of axes) {
        const current = window.NPCTraitGet(npc, positive);
        const input = window.prompt(
          "Change trait " + positive + "/" + negative + " (-100 to 100):\n" +
          "Positive = " + positive + ", negative = " + negative + ".\n" +
          "Current: " + current,
          String(current)
        );
        if (input === null) return;
        const value = Number(input.trim());
        if (!input.trim() || !Number.isInteger(value) || value < -100 || value > 100) {
          window.alert("Enter a whole number from -100 to 100. No changes were saved.");
          return;
        }
        changes.push({ name: value < 0 ? negative : positive, value: Math.abs(value) });
      }
      const relationInput = window.prompt("Change Relation (0 to 100):", String(npc.Love ?? 0));
      if (relationInput === null) return;
      const relation = Number(relationInput.trim());
      if (!relationInput.trim() || !Number.isInteger(relation) || relation < 0 || relation > 100) {
        window.alert("Enter a whole number from 0 to 100. No changes were saved.");
        return;
      }
      if (typeof window.NPCEventGet !== "function" || typeof window.NPCEventAdd !== "function") {
        window.alert("The game's NPC date functions are unavailable. No changes were saved.");
        return;
      }
      const now = Number(window.CurrentTime) || Date.now();
      const entry = Number(window.NPCEventGet(npc, "PrivateRoomEntry"));
      const days = entry > 0 ? Math.max(0, Math.floor((now - entry) / 86400000)) : 0;
      const daysInput = window.prompt("Change days together with this NPC (0 or more):", String(days));
      if (daysInput === null) return;
      const newDays = Number(daysInput.trim());
      if (!daysInput.trim() || !Number.isSafeInteger(newDays) || newDays < 0 || newDays > 36500) {
        window.alert("Enter a whole number from 0 to 36500. No changes were saved.");
        return;
      }
      const dayAdjustment = (newDays - days) * 86400000;
      window.NPCEventAdd(npc, "PrivateRoomEntry", now - newDays * 86400000);

      // Keep relationship milestones aligned with the adjusted time together.
      // Only shift events that actually exist; unrelated NPC history is untouched.
      if (dayAdjustment !== 0) {
        for (const eventName of ["NPCCollaring", "PlayerCollaring", "Girlfriend", "Fiancee", "Wife"]) {
          const eventTime = Number(window.NPCEventGet(npc, eventName));
          if (eventTime > 0) window.NPCEventAdd(npc, eventName, eventTime - dayAdjustment);
        }
      }

      for (const change of changes) window.NPCTraitSet(npc, change.name, change.value);
      npc.Love = relation;
      if (typeof window.NPCTraitDialog === "function") window.NPCTraitDialog(npc);
      npc.MustDraw = true;
      window.ServerPrivateCharacterSync();
    };

    window.PrivateDrawCharacter = function (...args) {
      for (const { npc } of cardPositions()) applyNpcName(npc);
      const result = originalPrivateDrawCharacter.apply(this, args);
      for (const { dressX } of cardPositions()) {
        window.DrawButton(dressX, 25, 63, 63, "", "White", "Icons/Dress.png", window.TextGet("Dress"));
      }
      return result;
    };

    window.PrivateClick = function (...args) {
      if (window.LogQuery("RentRoom", "PrivateRoom")) {
        for (const { npc, dressX } of cardPositions()) {
          if (window.MouseX >= dressX && window.MouseX < dressX + 63 &&
              window.MouseY >= 25 && window.MouseY < 88) {
            window.PrivateCharacterNewClothes = npc;
            window.CharacterAppearanceLoadCharacter(npc);
            return;
          }
        }
      }
      return originalPrivateClick.apply(this, args);
    };

    // Keep the Private Room uncluttered. NPC actions live in the costume editor.
    // HTML controls are used so they remain clickable regardless of canvas scaling.
    const npcTools = document.createElement("div");
    npcTools.id = "bc-shit-npc-editor-tools";
    Object.assign(npcTools.style, {
      position: "fixed", top: "12px", right: "12px", zIndex: "100000",
      display: "none", gap: "5px", padding: "8px", borderRadius: "8px",
      background: "rgba(25,25,35,0.94)", border: "1px solid #aaa",
      fontFamily: "Arial, sans-serif"
    });
    const toolButtons = {};
    for (const [key, label, action] of [
      ["rename", "Rename", renameNpc],
      ["collar", "Uncollar", removeSlaveCollar],
      ["enslave", "Enslave", makeNpcSlave],
      ["traits", "Traits", editNpcTraits]
    ]) {
      const button = document.createElement("button");
      button.textContent = label;
      button.type = "button";
      Object.assign(button.style, { padding: "7px 10px", cursor: "pointer", fontSize: "13px" });
      button.addEventListener("click", () => {
        const npc = window.CharacterAppearanceSelection;
        if (!npc || npc.ID === 0 || window.PrivateCharacterNewClothes !== npc) return;
        const isPrivateRoomNpc = Array.isArray(window.PrivateCharacter) &&
          window.PrivateCharacter.includes(npc);
        if (key === "collar" || isPrivateRoomNpc) action(npc);
      });
      npcTools.appendChild(button);
      toolButtons[key] = button;
    }
    document.body.appendChild(npcTools);
    const updateNpcTools = () => {
      const npc = window.CharacterAppearanceSelection;
      const visible = window.CurrentScreen === "Appearance" && npc &&
        npc.ID !== 0 && window.PrivateCharacterNewClothes === npc;
      npcTools.style.display = visible ? "flex" : "none";
      if (!visible) return;
      const isPrivateRoomNpc = Array.isArray(window.PrivateCharacter) &&
        window.PrivateCharacter.includes(npc);
      // Uncollar is available for any NPC opened through the Change Clothes
      // action. The remaining management tools only apply to Private Room NPCs.
      for (const key of ["rename", "enslave", "traits"]) {
        toolButtons[key].style.display = isPrivateRoomNpc ? "" : "none";
      }
      toolButtons.collar.style.display = slaveCollarFor(npc) ? "" : "none";
      toolButtons.enslave.style.display =
        isPrivateRoomNpc && !(npc.IsOwnedByPlayer?.() || npc.Owner === window.Player?.Name || npc.IsOwned?.()) ? "" : "none";
    };
    const npcToolsInterval = setInterval(updateNpcTools, 200);
    updateNpcTools();

    // Recruit NPCs encountered outside the Private Room. Do not mutate the
    // original room's NPC or assume PrivateVendor has been initialized.
    const recruitButton = document.createElement("button");
    recruitButton.type = "button";
    recruitButton.title = "Bring this NPC to your Private Room";
    recruitButton.setAttribute("aria-label", "Bring NPC to Private Room");
    recruitButton.id = "bc-shit-recruit-npc";
    Object.assign(recruitButton.style, {
      position: "fixed", top: "76px", right: "12px", zIndex: "100000",
      display: "none", alignItems: "center", gap: "6px", padding: "6px 10px",
      background: "#f8f8f8", color: "#111", border: "2px solid #555",
      borderRadius: "7px", cursor: "pointer", fontSize: "13px"
    });
    const roomIcon = document.createElement("img");
    roomIcon.src = "Icons/PrivateRoom.png";
    roomIcon.alt = "";
    Object.assign(roomIcon.style, { width: "30px", height: "30px", objectFit: "contain" });
    roomIcon.onerror = () => { roomIcon.style.display = "none"; };
    recruitButton.appendChild(roomIcon);
    recruitButton.appendChild(document.createTextNode("Private Room"));
    document.body.appendChild(recruitButton);
    const roomNpcButtons = new Map();
    // Keep recruited originals hidden only for this session. The set is
    // intentionally not rebuilt from saved Private Room data on relog.
    const recruitedNpcOriginAccountNames = new Set();
    const registerRecruitedNpcOrigin = accountName => {
      const id = String(accountName || "").trim();
      if (id) recruitedNpcOriginAccountNames.add(id);
    };
    const isRecruitedNpcOrigin = character => {
      const accountName = String(character?.AccountName || "").trim();
      return !!accountName && recruitedNpcOriginAccountNames.has(accountName);
    };
    const originalDrawCharacterForRecruit = window.DrawCharacter;
    if (typeof originalDrawCharacterForRecruit === "function") {
      window.DrawCharacter = function (character, x, y, zoom, ...rest) {
        if (isRecruitedNpcOrigin(character)) {
          for (const [key, button] of roomNpcButtons) {
            if (button.character === character ||
                button.character?.AccountName === character.AccountName) roomNpcButtons.delete(key);
          }
          return;
        }
        const result = originalDrawCharacterForRecruit.call(this, character, x, y, zoom, ...rest);
        if (window.CurrentModule === "Room" && window.CurrentScreen !== "Private" &&
            window.CurrentScreen !== "Appearance" && character && character.ID !== 0 &&
            character.Name && Array.isArray(character.Appearance) &&
            !window.PrivateCharacter.some(c => c && c.Name === character.Name) &&
            typeof window.DrawButton === "function") {
          const bx = Math.max(0, Math.min(1900, Number(x) + 350 * (Number(zoom) || 1)));
          const by = Math.max(0, Number(y) + 20);
          const dressX = bx + 74 <= 1930 ? bx + 74 : Math.max(0, bx - 74);
          const key = String(character.ID) + ":" + character.Name;
          roomNpcButtons.set(key, { character, x: bx, y: by, dressX, dressY: by, seen: Date.now() });
          window.DrawButton(bx, by, 70, 70, "", "White", "Icons/Private.png", "Bring to Private Room");
          window.DrawButton(dressX, by, 70, 70, "", "White", "Icons/Dress.png", "Change Clothes");
        }
        return result;
      };
    }
    const originalCharacterSetCurrentForRecruit = window.CharacterSetCurrent;
    if (typeof originalCharacterSetCurrentForRecruit === "function") {
      window.CharacterSetCurrent = function (character, ...args) {
        if (isRecruitedNpcOrigin(character)) return;
        return originalCharacterSetCurrentForRecruit.call(this, character, ...args);
      };
    }
    const recruitCandidate = () => {
      const npc = window.CurrentCharacter;
      if (!npc || npc.ID === 0 || !npc.Name || !Array.isArray(npc.Appearance) ||
          window.CurrentScreen === "Private" || window.CurrentScreen === "Appearance" ||
          !Array.isArray(window.PrivateCharacter) ||
          window.PrivateCharacter.some(c => c && c.Name === npc.Name)) return null;
      return npc;
    };
    let pendingRecruit = null;
    const makeRecord = member => {
      const record = {
        Name: member.Name, Love: member.Love ?? 0, Title: member.Title || "",
        Trait: Array.isArray(member.Trait) ? member.Trait.map(t => ({ ...t })) : [],
        Cage: member.Cage, Owner: member.Owner, Lover: member.Lover,
        AssetFamily: member.AssetFamily,
        Appearance: window.ServerAppearanceBundle(member.Appearance),
        AppearanceFull: window.ServerAppearanceBundle(member.AppearanceFull || member.Appearance),
        ArousalSettings: member.ArousalSettings ? { ...member.ArousalSettings } : undefined,
        Event: Array.isArray(member.Event) ? member.Event.map(e => ({ ...e })) : []
      };
      if (member.FromPandora != null) record.FromPandora = member.FromPandora;
      return record;
    };
    // Only insert saved NPC data when the Private Room's own loader is about
    // to convert it into a complete live Character. Raw records in the live
    // list break the game's draw/update loop outside the Private Room.
    const originalPrivateLoadForRecruit = window.PrivateLoad;
    if (typeof originalPrivateLoadForRecruit === "function") {
      window.PrivateLoad = function (...args) {
        // PrivateLoad randomly assigns existing NPCs to the bed on entry.
        // Suppress that side effect only when this entry completes recruitment.
        const recruiting = !!pendingRecruit;
        const originalRandomBed = window.PrivateRandomBed;
        if (recruiting && typeof originalRandomBed === "function")
          window.PrivateRandomBed = function () {};
        let result;
        try {
          result = originalPrivateLoadForRecruit.apply(this, args);
        } finally {
          if (recruiting && typeof originalRandomBed === "function")
            window.PrivateRandomBed = originalRandomBed;
        }
        if (!pendingRecruit) return result;
        const pending = pendingRecruit;
        pendingRecruit = null;
        try {
          if (window.PrivateCharacter.some(c => c && c.Name === pending.record.Name)) return result;
          if (typeof window.PrivateAddCharacter !== "function") return result;
          const added = window.PrivateAddCharacter(pending.source, "", true);
          if (pending.record.Trait?.length) {
            added.Trait = pending.record.Trait.map(t => ({ ...t }));
            if (typeof window.NPCTraitDialog === "function") window.NPCTraitDialog(added);
          }
          added.Love = pending.record.Love;
          if (pending.record.Title) added.Title = pending.record.Title;
          if (typeof window.ServerPrivateCharacterSync === "function") window.ServerPrivateCharacterSync();
        } catch (error) {
          void 0;
          window.alert("Private Room opened, but NPC recruitment failed.");
        }
        return result;
      };
    }
    const requestRecruit = npc => {
      if (!npc || pendingRecruit) return false;
      if (typeof window.ServerAppearanceBundle !== "function" ||
          typeof window.ServerAccountUpdate?.QueueData !== "function") {
        window.alert("Private Room saving functions are not available.");
        return;
      }
      if (!window.confirm("Bring " + npc.Name + " to your Private Room?\\n\\n" +
          "Recruitment will complete when you enter your Private Room.")) return false;
      try {
        const sourceAccountName = String(npc.AccountName || "").trim();
        if (!sourceAccountName) {
          window.alert("This NPC has no room identity, so it cannot be safely moved.");
          return false;
        }
        const record = makeRecord(npc);
        const now = Number(window.CurrentTime) || Date.now();
        const entry = record.Event.find(e => e.Name === "PrivateRoomEntry");
        if (entry) entry.Value = now;
        else record.Event.push({ Name: "PrivateRoomEntry", Value: now });
        registerRecruitedNpcOrigin(sourceAccountName);
        pendingRecruit = { source: npc, record, sourceAccountName };
        recruitButton.style.display = "none";
        // No server writes, PrivateCharacter changes, or NPC initialization
        // while the originating dialogue is still active.
        return true;
      } catch (error) {
        void 0;
        window.alert("Could not prepare NPC recruitment.");
        return false;
      }
    };
    const requestNpcDress = npc => {
      if (!npc || npc.ID === 0 || !Array.isArray(npc.Appearance)) return false;
      if (typeof window.CharacterAppearanceLoadCharacter !== "function") {
        window.alert("The game's NPC clothing editor is unavailable.");
        return;
      }
      const previousTarget = window.PrivateCharacterNewClothes;
      try {
        // Always end the active NPC conversation before opening the clothing editor.
        // DialogLeave is the game's own dialogue-exit routine; retain the local npc
        // reference so the correct character is still passed to the appearance editor.
        if (window.CurrentCharacter != null) {
          if (typeof window.DialogLeave === "function") {
            window.DialogLeave();
          } else {
            if (window.Player) window.Player.FocusGroup = null;
            window.CurrentCharacter.FocusGroup = null;
            window.DialogInventory = null;
            window.CurrentCharacter = null;
          }
        }
        // Reuse the same target flag and appearance editor as the Private Room Dress button.
        window.PrivateCharacterNewClothes = npc;
        // Keep body-part groups locked for this editor session. The temporary
        // flag below only covers initialization; WardrobeGroupAccessible is
        // called later as the user switches tabs.
        const previousClothingOnlyCharacter = window.__bcShitNpcClothingOnlyCharacter;
        window.__bcShitNpcClothingOnlyCharacter = npc;
        const previousClothingOnly = window.__bcShitNpcClothingOnly;
        window.__bcShitNpcClothingOnly = true;
        try {
          window.CharacterAppearanceLoadCharacter(npc);
        } catch (error) {
          if (previousClothingOnlyCharacter === undefined) delete window.__bcShitNpcClothingOnlyCharacter;
          else window.__bcShitNpcClothingOnlyCharacter = previousClothingOnlyCharacter;
          throw error;
        } finally {
          if (previousClothingOnly === undefined) delete window.__bcShitNpcClothingOnly;
          else window.__bcShitNpcClothingOnly = previousClothingOnly;
        }
        return true;
      } catch (error) {
        window.PrivateCharacterNewClothes = previousTarget;
        void 0;
        window.alert("Could not open the NPC clothing editor.");
        return false;
      }
    };
    const previousRecruitRequest = window.__bcShitRequestRecruit;
    const previousNpcDressRequest = window.__bcShitRequestNpcDress;
    window.__bcShitRequestRecruit = requestRecruit;
    window.__bcShitRequestNpcDress = requestNpcDress;
    const onRoomNpcActionCanvasClick = event => {
      if (window.CurrentModule !== "Room" || window.CurrentScreen === "Private" ||
          window.CurrentScreen === "Appearance") return;
      const canvas = event.target;
      if (!(canvas instanceof HTMLCanvasElement)) return;
      const rect = canvas.getBoundingClientRect();
      const mx = (event.clientX - rect.left) * 2000 / rect.width;
      const my = (event.clientY - rect.top) * 1000 / rect.height;
      for (const button of roomNpcButtons.values()) {
        if (Date.now() - button.seen > 500) continue;
        const inDressButton = mx >= button.dressX && mx <= button.dressX + 70 &&
          my >= button.dressY && my <= button.dressY + 70;
        const inRecruitButton = mx >= button.x && mx <= button.x + 70 &&
          my >= button.y && my <= button.y + 70;
        if (inDressButton || inRecruitButton) {
          event.preventDefault();
          event.stopImmediatePropagation();
          if (inDressButton) requestNpcDress(button.character);
          else requestRecruit(button.character);
          return;
        }
      }
    };
    document.addEventListener("click", onRoomNpcActionCanvasClick, true);
    const recruitInterval = setInterval(() => {
      recruitButton.style.display = "none";
    }, 250);

    window.__bcShitNpcDressButtonInstalled = true;
    window.__restoreBCShitNpcDressButton = () => {
      window.PrivateDrawCharacter = originalPrivateDrawCharacter;
      window.PrivateClick = originalPrivateClick;
      clearInterval(npcToolsInterval);
      npcTools.remove();
      clearInterval(recruitInterval);
      recruitButton.remove();
      document.removeEventListener("click", onRoomNpcActionCanvasClick, true);
      if (typeof originalDrawCharacterForRecruit === "function") window.DrawCharacter = originalDrawCharacterForRecruit;
      if (typeof originalCharacterSetCurrentForRecruit === "function") {
        window.CharacterSetCurrent = originalCharacterSetCurrentForRecruit;
      }
      if (typeof originalPrivateLoadForRecruit === "function") window.PrivateLoad = originalPrivateLoadForRecruit;
      if (previousRecruitRequest === undefined) delete window.__bcShitRequestRecruit;
      else window.__bcShitRequestRecruit = previousRecruitRequest;
      if (previousNpcDressRequest === undefined) delete window.__bcShitRequestNpcDress;
      else window.__bcShitRequestNpcDress = previousNpcDressRequest;
      delete window.__bcShitNpcDressButtonInstalled;
      delete window.__restoreBCShitNpcDressButton;
      void 0;
    };
    npcDressButtonInstalled = true;
  }


  // Addon Settings menu: available from the player's own Information Sheet.
  const addonMenuTexture = "https://cdn.jsdelivr.net/gh/darthswimfoot/BC-Shit@ee2a6d3d5db9eb82187572a0ec95cb4a4bc4cb99/sprites/menu.png";
  const addonMenuButton = { x: 750, y: 0, width: 500, height: 36 };
  let addonSlidersEnabled = false;
  let addonTieAnyNpcEnabled = false;
  let addonInstaBindEnabled = false;
  let addonUnrestrictEnabled = false;
  let addonUnrestrictOriginals = null;
  let addonMenuOverlay = null;
  const addonNpcAllowItemOriginals = new WeakMap();
  const addonNpcAllowItemTouched = new Set();
  const addonEnableNpcItemAccess = character => {
    if (!addonTieAnyNpcEnabled || !character || typeof character !== "object") return;
    if (!addonNpcAllowItemOriginals.has(character)) {
      addonNpcAllowItemOriginals.set(character, character.AllowItem);
      addonNpcAllowItemTouched.add(character);
    }
    character.AllowItem = true;
  };
  const addonSetTieAnyNpc = enabled => {
    addonTieAnyNpcEnabled = !!enabled;
    if (!addonTieAnyNpcEnabled) {
      // Restore each character's previous permission when the cheat is switched off.
      // WeakMap entries are intentionally kept weakly keyed and are harmless afterward.
      // Characters encountered again while disabled will be left to the game's own rules.
      for (const character of addonNpcAllowItemTouched) {
        if (character && addonNpcAllowItemOriginals.has(character)) {
          character.AllowItem = addonNpcAllowItemOriginals.get(character);
          addonNpcAllowItemOriginals.delete(character);
        }
      }
      addonNpcAllowItemTouched.clear();
    } else {
      addonEnableNpcItemAccess(window.CurrentCharacter);
      if (Array.isArray(window.PrivateCharacter)) {
        for (const character of window.PrivateCharacter) addonEnableNpcItemAccess(character);
      }
    }
  };
  const addonSetUnrestrict = enabled => {
    addonUnrestrictEnabled = !!enabled;
    if (addonUnrestrictEnabled) {
      const player = window.Player;
      if (!player || addonUnrestrictOriginals) return;
      const methodNames = ["CanTalk", "CanWalk", "CanInteract", "IsBlind", "GetBlindLevel", "IsMouthBlocked", "IsGagged"];
      const methods = {};
      for (const name of methodNames) {
        if (typeof player[name] === "function") methods[name] = player[name];
      }
      const originalSpeechGag = typeof window.SpeechGetTotalGagLevel === "function" ? window.SpeechGetTotalGagLevel : null;
      const originalActivityPrerequisite = typeof window.ActivityCheckPrerequisite === "function" ? window.ActivityCheckPrerequisite : null;
      const originalInventoryAllow = typeof window.InventoryAllow === "function" ? window.InventoryAllow : null;
      const originalInventoryDisallow = typeof window.InventoryDisallow === "function" ? window.InventoryDisallow : null;
      const originalDialogPrerequisite = typeof window.DialogPrerequisite === "function" ? window.DialogPrerequisite : null;
      const originalGenderAllowed = typeof window.CharacterAppearanceGenderAllowed === "function" ? window.CharacterAppearanceGenderAllowed : null;
      const originalGroupIsBlocked = typeof window.InventoryGroupIsBlocked === "function" ? window.InventoryGroupIsBlocked : null;
      const equipTraceOriginals = {};
      const equipTraceNames = [
        "DialogItemClick", "DialogInventoryClick", "DialogStruggleStart", "DialogStruggleStop",
        "StruggleMinigameStart", "StruggleMinigameStop", "InventoryWear",
        "InventoryWearCraft", "CharacterAppearanceSetItem",
        "InventoryBlockedOrLimited", "InventoryIsPermissionBlocked",
        "InventoryCheckLimitedPermission", "InventoryGroupIsAvailable"
      ];
      for (const name of equipTraceNames) {
        if (typeof window[name] === "function") equipTraceOriginals[name] = window[name];
      }
      let traceClickActive = false;
      const traceClickHandler = () => {
        if (!addonUnrestrictEnabled || window.CurrentCharacter !== player ||
            window.DialogMenuMode !== "items") return;
        traceClickActive = true;
        // Keep the trace alive through the asynchronous struggle/minigame
        // completion path, not just the initial click handler.
        setTimeout(() => { traceClickActive = false; }, 12000);
      };
      addonUnrestrictOriginals = {
        player, methods, originalSpeechGag, originalActivityPrerequisite,
        originalInventoryAllow, originalInventoryDisallow, originalDialogPrerequisite, originalGenderAllowed,
        originalGroupIsBlocked, equipTraceOriginals, traceClickHandler
      };
      document.addEventListener("click", traceClickHandler, true);
      const traceEquipContext = name => traceClickActive && addonUnrestrictEnabled &&
        window.CurrentCharacter === player &&
        (window.DialogMenuMode === "items" || window.DialogMenuMode === "struggle" ||
          ["DialogStruggleStart", "DialogStruggleStop", "StruggleMinigameStart",
            "StruggleMinigameStop", "InventoryWear", "InventoryWearCraft",
            "CharacterAppearanceSetItem"].includes(name));
      const describeTraceArgs = args => args.map((value, index) => {
        if (value == null || ["string", "number", "boolean"].includes(typeof value)) return value;
        if (Array.isArray(value)) return { index, type: "Array", length: value.length };
        const asset = value.Asset || value;
        return {
          index,
          type: value.constructor && value.constructor.name || typeof value,
          name: value.Name,
          assetName: asset && asset.Name,
          groupName: asset && asset.Group && asset.Group.Name,
          itemType: value.Type,
          isPlayer: typeof value.IsPlayer === "function" ? value.IsPlayer() : undefined
        };
      });
      for (const [name, original] of Object.entries(equipTraceOriginals)) {
        window[name] = function (...args) {
          const trace = traceEquipContext(name);
          if (trace) void 0;
          // Probe the R134 equip gates at the DialogItemClick boundary. Internal
          // game calls may not pass through window-level wrappers, so evaluate
          // each gate directly and report its result without changing it.
          let gateProbe = null;
          if (trace && name === "DialogItemClick") {
            const clickItem = args.find(value => value && value.Asset && value.Asset.Group);
            const target = args.find(value => value && typeof value.ID === "number" && Array.isArray(value.Inventory)) ||
              (typeof window.CharacterGetCurrent === "function" ? window.CharacterGetCurrent() : null);
            const safeCheck = (label, callback) => {
              try { return { label, value: callback() }; }
              catch (error) { return { label, error: String(error) }; }
            };
            if (target && clickItem) {
              const currentItem = target.FocusGroup && typeof window.InventoryGet === "function"
                ? window.InventoryGet(target, target.FocusGroup.Name) : null;
              const asset = clickItem.Asset;
              gateProbe = {
                target: { id: target.ID, name: target.Name, isPlayer: target === player,
                  focusGroup: target.FocusGroup && target.FocusGroup.Name },
                clicked: { name: asset.Name, group: asset.Group && asset.Group.Name,
                  category: asset.Category, wear: asset.Wear, selfBondage: asset.SelfBondage,
                  worn: clickItem.Worn },
                currentItem: currentItem && { name: currentItem.Asset && currentItem.Asset.Name,
                  group: currentItem.Asset && currentItem.Asset.Group && currentItem.Asset.Group.Name },
                gates: [
                  safeCheck("InventoryBlockedOrLimited", () => window.InventoryBlockedOrLimited(target, clickItem)),
                  safeCheck("InventoryGroupIsBlocked(target,null,true)", () => window.InventoryGroupIsBlocked(target, null, true)),
                  safeCheck("InventoryGroupIsBlocked(target)", () => window.InventoryGroupIsBlocked(target)),
                  safeCheck("InventoryAllow", () => window.InventoryAllow(target, asset)),
                  safeCheck("InventoryChatRoomAllow", () => window.InventoryChatRoomAllow(asset.Category)),
                  safeCheck("DialogAllowItemClick", () => window.DialogAllowItemClick(currentItem, clickItem)),
                  safeCheck("DialogAlwaysAllowRestraint", () => window.DialogAlwaysAllowRestraint()),
                  safeCheck("SelfBondageSkill", () => window.SkillGetLevel(player, "SelfBondage"))
                ]
              };
            } else {
              gateProbe = { note: "Could not identify target character and clicked inventory item from arguments",
                argCount: args.length, args: describeTraceArgs(args) };
            }
            void 0;
          }
          try {
            const result = original.apply(this, args);
            if (trace) void 0;
            if (trace && name === "DialogItemClick") {
              const target = args.find(value => value && typeof value.ID === "number" && Array.isArray(value.Inventory)) ||
                (typeof window.CharacterGetCurrent === "function" ? window.CharacterGetCurrent() : null);
              const clicked = args.find(value => value && value.Asset && value.Asset.Group);
              const group = clicked && clicked.Asset && clicked.Asset.Group && clicked.Asset.Group.Name;
              void 0;
            }
            return result;
          } catch (error) {
            if (trace) void 0;
            throw error;
          }
        };
      }
      player.CanTalk = () => true;
      player.CanWalk = () => true;
      player.CanInteract = () => true;
      player.IsBlind = () => false;
      player.GetBlindLevel = () => 0;
      player.IsMouthBlocked = () => false;
      player.IsGagged = () => false;
      if (originalSpeechGag) {
        window.SpeechGetTotalGagLevel = function (character, ...args) {
          if (character === window.Player) return 0;
          return originalSpeechGag.call(this, character, ...args);
        };
      }
      if (originalActivityPrerequisite) {
        window.ActivityCheckPrerequisite = function (prerequisite, acting, acted, group, ...args) {
          if (acting === window.Player &&
              ["UseHands", "UseArms", "UseFeet", "UseMouth", "UseTongue"].includes(prerequisite)) return true;
          return originalActivityPrerequisite.call(this, prerequisite, acting, acted, group, ...args);
        };
      }
      // Keep the item menu's usable/unusable sorting consistent with the
      // prerequisite bypass. This is scoped to the player's dialog item menu.
      if (originalInventoryAllow) {
        window.InventoryAllow = function (character, asset, ...args) {
          // The struggle minigame revalidates the pending item after DialogItemClick
          // has already switched the menu from "items" to "struggle".
          if (character === player && window.CurrentCharacter === player &&
              (window.DialogMenuMode === "items" || window.DialogMenuMode === "struggle")) return true;
          return originalInventoryAllow.call(this, character, asset, ...args);
        };
      }
      // The item menu validates equipment through InventoryDisallow(), which
      // evaluates prerequisites on a temporary character clone. Bypass those
      // checks only while equipping items on the player through the dialog menu.
      if (originalInventoryDisallow) {
        window.InventoryDisallow = function (character, asset, ...args) {
          if (window.CurrentCharacter === window.Player && window.DialogMenuMode === "items") return null;
          return originalInventoryDisallow.call(this, character, asset, ...args);
        };
      }
      // Clothing and restraint assets can block other inventory groups before
      // prerequisite checks or the struggle/equip sequence begins. Unrestrict
      // bypasses those group blocks only for the player's own item menu.
      if (originalGroupIsBlocked) {
        window.InventoryGroupIsBlocked = function (character, ...args) {
          // StruggleMinigameWasInterrupted() checks group blocks again after the
          // dialog has entered "struggle" mode; keep Unrestrict active for that check.
          if (character === player && window.CurrentCharacter === player &&
              (window.DialogMenuMode === "items" || window.DialogMenuMode === "struggle")) return false;
          return originalGroupIsBlocked.call(this, character, ...args);
        };
      }
      // R134 routes asset-level dialog prerequisites through DialogPrerequisite().
      // Bypass them only while selecting items for the player; preserve the
      // original function and its this-binding everywhere else.
      if (originalDialogPrerequisite) {
        window.DialogPrerequisite = function (...args) {
          if (window.CurrentCharacter === player && window.DialogMenuMode === "items") return true;
          return originalDialogPrerequisite.apply(this, args);
        };
      }
      // Opposite-gender items are filtered while the dialog item list is built.
      // Scope this bypass to the player's item menu; leave the wardrobe unchanged.
      if (originalGenderAllowed) {
        window.CharacterAppearanceGenderAllowed = function (asset, ...args) {
          if (window.DialogMenuMode === "items" && window.CurrentCharacter === window.Player) return true;
          return originalGenderAllowed.call(this, asset, ...args);
        };
      }

    } else if (addonUnrestrictOriginals) {
      const {
        player, methods, originalSpeechGag, originalActivityPrerequisite,
        originalInventoryAllow, originalInventoryDisallow, originalDialogPrerequisite, originalGenderAllowed,
        originalGroupIsBlocked, equipTraceOriginals, traceClickHandler
      } = addonUnrestrictOriginals;
      for (const [name, method] of Object.entries(methods)) player[name] = method;
      if (originalSpeechGag) window.SpeechGetTotalGagLevel = originalSpeechGag;
      if (originalActivityPrerequisite) window.ActivityCheckPrerequisite = originalActivityPrerequisite;
      if (originalInventoryAllow) window.InventoryAllow = originalInventoryAllow;
      if (originalInventoryDisallow) window.InventoryDisallow = originalInventoryDisallow;
      if (originalDialogPrerequisite) window.DialogPrerequisite = originalDialogPrerequisite;
      if (originalGenderAllowed) window.CharacterAppearanceGenderAllowed = originalGenderAllowed;
      if (originalGroupIsBlocked) window.InventoryGroupIsBlocked = originalGroupIsBlocked;
      for (const [name, original] of Object.entries(equipTraceOriginals || {})) window[name] = original;
      if (traceClickHandler) document.removeEventListener("click", traceClickHandler, true);
      addonUnrestrictOriginals = null;
    }
  };
  const addonAddAllNonBuyableItems = () => {
    const player = window.Player;
    const groups = Array.isArray(window.AssetGroup) ? window.AssetGroup : [];
    if (!player || !Array.isArray(player.Inventory) || typeof window.InventoryAdd !== "function") {
      void 0;
      return;
    }

    // Explicit exceptions reported missing by the user. Resolve against the live
    // asset database so item naming differences between game versions are handled.
    const requested = [
      { label: "Studded Blindfold", groups: ["ItemHead"], names: ["StuddedBlindfold"] },
      { label: "GGTS Helmet", groups: ["ItemHood"], names: ["FuturisticHelmet"] },
      { label: "GGTS Slave Helmet", groups: ["ItemHood"], names: ["GGTSSlaveHelmet", "FuturisticHelmetSlave", "TechnoHelmetSlave"] },
      { label: "Pony Hood", groups: ["ItemHood"], names: ["PonyHood"] },
      { label: "Owner Timer Padlock", groups: ["ItemMisc", "ItemDevices"], names: ["OwnerTimerPadlock"] },
      { label: "D/S Family Padlock", groups: ["ItemMisc", "ItemDevices"], names: ["DSFamilyPadlock", "DSFamilyPadLock"] },
      { label: "Owner Padlock", groups: ["ItemMisc", "ItemDevices"], names: ["OwnerPadlock"] },
      { label: "Serving Tray (body)", groups: ["ItemMisc"], names: ["ServingTray"] },
      { label: "Serving Tray (torso)", groups: ["ItemTorso"], names: ["ServingTray"] },
      { label: "Bit Gag", groups: ["ItemMouth", "ItemMouth2", "ItemMouth3"], names: ["HarnessPonyBits", "PonyBits", "BitGag"] },
      { label: "Duster Gag", groups: ["ItemMouth", "ItemMouth2", "ItemMouth3"], names: ["DusterGag"] },
      { label: "Nursery Milk", groups: ["ItemMouth", "ItemMouth2", "ItemMouth3"], names: ["RegressedMilk", "NurseryMilk"] },
      { label: "Medical Bed Restraints (arms)", groups: ["ItemArms"], names: ["MedicalBedRestraints"] },
      { label: "Pillory", groups: ["ItemArms"], names: ["Pillory"] },
      { label: "Lover Name Tag", groups: ["ItemNeckAccessories"], names: ["CollarNameTagLover", "LoverNameTag"] },
      { label: "Hoof Mittens", groups: ["ItemHands"], names: ["HoofMittens"] },
      { label: "Baguette", groups: ["ItemHandheld"], names: ["Baguette"] },
      { label: "Cosplay Girl Power Staff", groups: ["ItemHandheld"], names: ["CosplayGirlPowerStaff"] },
      { label: "Gavel", groups: ["ItemHandheld"], names: ["Gavel"] },
      { label: "For Sale Sign", groups: ["ItemHandheld"], names: ["ForSaleSign"] },
      { label: "Long Duster", groups: ["ItemHandheld"], names: ["LongDuster"] },
      { label: "Tennis Racket", groups: ["ItemHandheld"], names: ["TennisRacket"] },
      { label: "Water Filled Milk Can", groups: ["ItemDevices"], names: ["MilkCan", "WaterFilledMilkCan"] },
      { label: "Water Torture Cell", groups: ["ItemDevices"], names: ["WaterCell", "WaterTortureCell"] },
      { label: "Love Chastity Belt", groups: ["ItemPelvis"], names: ["LoveChastityBelt"] },
      { label: "Strap-On Panties", groups: ["ItemPelvis"], names: ["StraponPanties"] },
      { label: "Lovers Vibrator", groups: ["ItemVulva"], names: ["LoversVibrator"] },
      { label: "Rainbow Wand", groups: ["ItemVulva"], names: ["RainbowWand"] },
      { label: "Wand", groups: ["ItemVulva"], names: ["Wand"] },
      { label: "Medical Bed Restraints (legs)", groups: ["ItemLegs"], names: ["MedicalBedRestraints"] },
      { label: "Medical Bed Restraints (ankles)", groups: ["ItemFeet"], names: ["MedicalBedRestraints"] },
      { label: "Pony Boots", groups: ["ItemBoots", "Shoes"], names: ["PonyBoots"] }
    ];
    const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const groupByName = new Map(groups
      .filter(group => group && group.Family === player.AssetFamily && Array.isArray(group.Asset))
      .map(group => [group.Name, group]));
    const resolved = [];
    const unresolved = [];

    for (const spec of requested) {
      // Search the preferred slot first, but don't assume the current asset
      // group matches the slot where the item appears in item permissions.
      const preferredGroups = spec.groups.map(name => groupByName.get(name)).filter(Boolean);
      const searchGroups = [
        ...preferredGroups,
        ...[...groupByName.values()].filter(group => !spec.groups.includes(group.Name))
      ];
      const wanted = normalize(spec.label.replace(/ \\([^)]*\\)$/, ""));
      const matches = [];
      for (const group of searchGroups) {
        for (const asset of group.Asset) {
          if (!asset || typeof asset.Name !== "string" || !asset.Name) continue;
          const dynamicName = (() => {
            if (typeof asset.DynamicName !== "function") return "";
            try { return asset.DynamicName(player) || ""; } catch (_) { return ""; }
          })();
          const descriptions = [asset.Description, dynamicName];
          if (typeof window.AssetDescription === "function") {
            try { descriptions.push(window.AssetDescription(asset)); } catch (_) {}
          }
          const exactName = spec.names.some(name => normalize(name) === normalize(asset.Name));
          const exactDescription = descriptions.some(value => value && normalize(value) === wanted);
          if (exactName || exactDescription) {
            const preferred = spec.groups.includes(group.Name);
            matches.push({
              asset, group,
              score: (exactName ? 100 : 0) + (exactDescription ? 80 : 0) +
                (preferred ? 10 : 0)
            });
          }
        }
      }
      // Bit Gag is intentionally defined in three separate mouth slots
      // (ItemMouth, ItemMouth2, ItemMouth3). Add every exact slot definition,
      // not just the highest-scoring first match.
      if (spec.label === "Bit Gag") {
        const slotMatches = matches.filter(match =>
          spec.groups.includes(match.group.Name) &&
          spec.names.some(name => normalize(name) === normalize(match.asset.Name))
        );
        const uniqueSlots = new Map(slotMatches.map(match => [
          match.group.Name + "\\u0000" + match.asset.Name,
          { Name: match.asset.Name, Group: match.group.Name }
        ]));
        if (uniqueSlots.size) {
          resolved.push(...uniqueSlots.values());
          continue;
        }
      }
      matches.sort((a, b) => b.score - a.score);
      const best = matches[0];
      if (best) {
        resolved.push({ Name: best.asset.Name, Group: best.group.Name });
      } else {
        unresolved.push(spec.label);
        const describeAsset = (asset, groupName) => {
          let dynamicName = "";
          let displayName = "";
          try {
            if (typeof asset.DynamicName === "function") dynamicName = asset.DynamicName(player) || "";
          } catch (error) { dynamicName = "[DynamicName threw: " + String(error) + "]"; }
          try {
            if (typeof window.AssetDescription === "function") displayName = window.AssetDescription(asset) || "";
          } catch (error) { displayName = "[AssetDescription threw: " + String(error) + "]"; }
          return {
            group: groupName,
            name: asset.Name,
            description: asset.Description || "",
            dynamicName,
            assetDescription: displayName,
            value: asset.Value
          };
        };
        const hoodGroup = groupByName.get("ItemHood");
        void 0;
      }
    }

    // Also include every zero-value item, as before.
    const items = [];
    for (const group of groupByName.values()) {
      for (const asset of group.Asset) {
        if (!asset || asset.Value !== 0 || typeof asset.Name !== "string" || !asset.Name) continue;
        if (typeof asset.DynamicAllowInventoryAdd === "function") {
          try { if (!asset.DynamicAllowInventoryAdd(player)) continue; }
          catch (error) {
            void 0;
            continue;
          }
        }
        items.push({ Name: asset.Name, Group: group.Name });
      }
    }

    const combined = new Map();
    for (const item of [...items, ...resolved]) combined.set(item.Group + "\\u0000" + item.Name, item);
    const before = player.Inventory.length;
    try {
      const batch = [...combined.values()];
      if (typeof window.InventoryAddMany === "function") {
        window.InventoryAddMany(player, batch, false);
      } else {
        for (const item of batch) window.InventoryAdd(player, item.Name, item.Group, false);
      }
      const added = player.Inventory.length - before;
      if (added > 0 && typeof window.ServerPlayerInventorySync === "function") {
        window.ServerPlayerInventorySync();
      }
      void 0;
      const missingText = unresolved.length ? "\\nCould not find in this game version: " + unresolved.join(", ") : "";
      window.alert?.(`Added ${added} items (${batch.length} eligible, including the requested missing items).${missingText}`);
    } catch (error) {
      void 0;
      window.alert?.("Could not add all items. Check the console for details.");
    }
  };
  const closeAddonMenu = () => {
    if (addonMenuOverlay) addonMenuOverlay.remove();
    addonMenuOverlay = null;
  };
  const openAddonMenu = () => {
    if (addonMenuOverlay) return;
    const overlay = document.createElement("div");
    overlay.id = "bc-shit-settings-menu";
    Object.assign(overlay.style, {
      position: "fixed", inset: "0", width: "100vw", height: "100vh",
      zIndex: "2147483000", overflow: "hidden", background: "#000"
    });

    const background = document.createElement("img");
    background.src = addonMenuTexture;
    background.alt = "";
    Object.assign(background.style, {
      position: "absolute", inset: "0", width: "100%", height: "100%",
      objectFit: "fill", userSelect: "none", pointerEvents: "none"
    });
    overlay.appendChild(background);

    const makeMenuButton = (label, styles) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      Object.assign(button.style, {
        position: "absolute", border: "2px solid rgba(255,255,255,0.9)",
        borderRadius: "8px", padding: "14px 28px",
        color: "#fff", background: "rgba(20,20,25,0.88)",
        font: "bold 22px Arial, sans-serif", cursor: "pointer",
        textShadow: "0 1px 3px #000", boxShadow: "0 2px 10px rgba(0,0,0,0.5)",
        ...styles
      });
      return button;
    };

    const cheatsButton = makeMenuButton("Cheats", {
      left: "50%", top: "50%", transform: "translate(-50%, -50%)",
      minWidth: "220px", minHeight: "76px"
    });
    overlay.appendChild(cheatsButton);

    const backButton = makeMenuButton("Back", {
      top: "28px", left: "28px", minWidth: "100px", height: "58px",
      padding: "0 16px", fontSize: "18px", display: "none"
    });
    backButton.addEventListener("click", () => {
      cheatsButton.style.display = "";
      cheatButtons.style.display = "none";
      backButton.style.display = "none";
    });
    overlay.appendChild(backButton);

    const cheatButtons = document.createElement("div");
    Object.assign(cheatButtons.style, {
      position: "absolute", left: "50%", top: "50%",
      transform: "translate(-50%, -50%)", display: "none",
      gridTemplateColumns: "minmax(260px, 300px) minmax(260px, 300px)",
      gridTemplateRows: "76px 76px 76px", columnGap: "28px", rowGap: "28px",
      alignItems: "center", justifyItems: "stretch",
      width: "max-content", maxWidth: "calc(100vw - 40px)"
    });
    const cheatTooltip = document.createElement("div");
    Object.assign(cheatTooltip.style, {
      position: "fixed", display: "none", zIndex: "2147483647",
      maxWidth: "320px", padding: "9px 12px", borderRadius: "7px",
      border: "1px solid rgba(255,255,255,0.85)",
      background: "rgba(15,15,20,0.96)", color: "#fff",
      font: "15px Arial, sans-serif", lineHeight: "1.35",
      textShadow: "0 1px 2px #000", boxShadow: "0 3px 12px rgba(0,0,0,0.65)",
      pointerEvents: "none"
    });
    overlay.appendChild(cheatTooltip);
    const addCheatTooltip = (button, description) => {
      button.addEventListener("mouseenter", event => {
        cheatTooltip.textContent = description();
        cheatTooltip.style.display = "block";
        const x = Math.min(event.clientX + 16, window.innerWidth - 340);
        const y = Math.min(event.clientY + 18, window.innerHeight - 90);
        cheatTooltip.style.left = Math.max(8, x) + "px";
        cheatTooltip.style.top = Math.max(8, y) + "px";
      });
      button.addEventListener("mousemove", event => {
        const x = Math.min(event.clientX + 16, window.innerWidth - 340);
        const y = Math.min(event.clientY + 18, window.innerHeight - 90);
        cheatTooltip.style.left = Math.max(8, x) + "px";
        cheatTooltip.style.top = Math.max(8, y) + "px";
      });
      button.addEventListener("mouseleave", () => {
        cheatTooltip.style.display = "none";
      });
    };

    const slidersButton = makeMenuButton(
      addonSlidersEnabled ? "Disable Sliders" : "Enable Sliders",
      { position: "relative", gridColumn: "1", gridRow: "1", minWidth: "300px", minHeight: "76px", padding: "14px 22px" }
    );
    slidersButton.addEventListener("click", () => {
      addonSlidersEnabled = !addonSlidersEnabled;
      slidersButton.textContent = addonSlidersEnabled ? "Disable Sliders" : "Enable Sliders";
    });
    addCheatTooltip(slidersButton, () =>
      `${addonSlidersEnabled ? "Disable" : "Enable"} being able to click on a stat's value, press enter to change it.`);
    const tieAnyNpcButton = makeMenuButton(
      addonTieAnyNpcEnabled ? "Stop Tying Any NPC" : "Tie Any NPC",
      { position: "relative", minWidth: "300px", minHeight: "76px", padding: "14px 22px" }
    );
    tieAnyNpcButton.addEventListener("click", () => {
      addonSetTieAnyNpc(!addonTieAnyNpcEnabled);
      tieAnyNpcButton.textContent = addonTieAnyNpcEnabled ? "Stop Tying Any NPC" : "Tie Any NPC";
    });
    addCheatTooltip(tieAnyNpcButton, () =>
      `${addonTieAnyNpcEnabled ? "Disable" : "Enable"} being able to tie up any NPC.`);
    tieAnyNpcButton.style.gridColumn = "2";
    tieAnyNpcButton.style.gridRow = "1";
    const instaBindButton = makeMenuButton(
      addonInstaBindEnabled ? "Turn Insta-Bind Off" : "Turn Insta-Bind On",
      { position: "relative", gridColumn: "1", gridRow: "2", minWidth: "300px", minHeight: "76px", padding: "14px 22px" }
    );
    instaBindButton.addEventListener("click", () => {
      addonInstaBindEnabled = !addonInstaBindEnabled;
      instaBindButton.textContent = addonInstaBindEnabled ? "Turn Insta-Bind Off" : "Turn Insta-Bind On";
    });
    addCheatTooltip(instaBindButton, () =>
      `${addonInstaBindEnabled ? "Disable" : "Enable"} instantly putting on any bondage item.`);
    cheatButtons.appendChild(slidersButton);
    cheatButtons.appendChild(tieAnyNpcButton);
    cheatButtons.appendChild(instaBindButton);
    const unrestrictButton = makeMenuButton(
      addonUnrestrictEnabled ? "Disable Unrestrict" : "Enable Unrestrict",
      { position: "relative", gridColumn: "2", gridRow: "2", minWidth: "300px", minHeight: "76px", padding: "14px 22px" }
    );
    unrestrictButton.addEventListener("click", () => {
      addonSetUnrestrict(!addonUnrestrictEnabled);
      unrestrictButton.textContent = addonUnrestrictEnabled ? "Disable Unrestrict" : "Enable Unrestrict";
    });
    addCheatTooltip(unrestrictButton, () =>
      `${addonUnrestrictEnabled ? "Disable" : "Enable"} Unrestricted Mode, you aren't restricted to the normal rules of gameplay.`);
    cheatButtons.appendChild(unrestrictButton);
    const addItemsButton = makeMenuButton("Add All Non-Buyable + Missing Items", {
      position: "relative", gridColumn: "1 / span 2", gridRow: "3",
      minWidth: "300px", minHeight: "76px", padding: "14px 22px"
    });
    addItemsButton.addEventListener("click", addonAddAllNonBuyableItems);
    addCheatTooltip(addItemsButton, () => "Add every item you can't buy.");
    cheatButtons.appendChild(addItemsButton);
    cheatButtons.style.display = "none";
    overlay.appendChild(cheatButtons);

    cheatsButton.addEventListener("click", () => {
      cheatsButton.style.display = "none";
      cheatButtons.style.display = "grid";
      backButton.style.display = "";
    });

    const exitButton = makeMenuButton("✕", {
      top: "28px", right: "28px", width: "58px", height: "58px",
      padding: "0", fontSize: "28px", lineHeight: "1"
    });
    exitButton.setAttribute("aria-label", "Exit Addon Settings");
    exitButton.title = "Exit";
    exitButton.addEventListener("click", closeAddonMenu);
    overlay.appendChild(exitButton);

    document.body.appendChild(overlay);
    addonMenuOverlay = overlay;
  };

  if (typeof window.InformationSheetRun === "function" &&
      typeof window.InformationSheetClick === "function" &&
      !window.__bcShitSettingsMenuInstalled) {
    const originalInformationSheetRun = window.InformationSheetRun;
    const originalInformationSheetClick = window.InformationSheetClick;
    const originalDialogClick = typeof window.DialogClick === "function" ? window.DialogClick : null;
    const originalCharacterDialogSubstitution = typeof window.CharacterDialogSubstitution === "function"
      ? window.CharacterDialogSubstitution : null;
    const originalCharacterAppearanceSetItem = typeof window.CharacterAppearanceSetItem === "function"
      ? window.CharacterAppearanceSetItem : null;
    const originalCharacterOnlineRefresh = typeof window.CharacterOnlineRefresh === "function"
      ? window.CharacterOnlineRefresh : null;
    const originalCharacterAppearanceReady = typeof window.CharacterAppearanceReady === "function"
      ? window.CharacterAppearanceReady : null;
    const originalCharacterAppearanceExit = typeof window.CharacterAppearanceExit === "function"
      ? window.CharacterAppearanceExit : null;
    const originalManagementRun = typeof window.ManagementRun === "function" ? window.ManagementRun : null;

    // CharacterDialogSubstitution is the game's actual NPC dialog placeholder
    // resolver. It runs after translation and processes both Dialog.Option and
    // Dialog.Result. Convert legacy hard-coded feminine wording immediately
    // before that native resolver runs, then let the game choose the pronouns.
    const addonPronounAssetName = character => {
      const pronounItem = Array.isArray(character?.Appearance)
        ? character.Appearance.find(item => item?.Asset?.Group?.Name === "Pronouns")
        : null;
      return typeof pronounItem?.Asset?.Name === "string" ? pronounItem.Asset.Name : "";
    };
    const addonCharacterIsMale = character => {
      if (!character || typeof character !== "object") return false;
      const pronounAsset = addonPronounAssetName(character);
      if (pronounAsset) return /^(He|Male)/i.test(pronounAsset);
      const subject = character.Pronouns?.Subject ?? character.PronounSubject ??
        character.Pronouns?.subject ?? "";
      if (typeof subject === "string" && subject.trim()) return /^he$/i.test(subject.trim());
      return character.AssetFamily === "Male3DCG" ||
        character.Gender === "Male" || character.Gender === "M";
    };
    // Keep the untranslated/original CSV text for each dialog line so it can
    // be re-converted if the player changes Pronouns during the same session.
    const addonNpcDialogOriginalText = new WeakMap();
    const addonConvertNpcDialogString = (value, npcMale, playerMale) => {
      if (typeof value !== "string") return value;
      let result = value;
      if (npcMale) {
        result = result
          .replace(/\b(She|she)\b/g, match => match === "She" ? "He" : "he")
          .replace(/\b(Herself|herself)\b/g, match => match === "Herself" ? "Himself" : "himself")
          .replace(/\b(Hers|hers)\b/g, match => match === "Hers" ? "His" : "his")
          // "Her restrained" uses her as an object pronoun, not a possessive.
          .replace(/\b(Her|her)(?=\s+restrained\b)/gi, match => match === "Her" ? "Him" : "him")
          .replace(/\b(Her|her)(?=\s+[a-z])/g, match => match === "Her" ? "His" : "his")
          .replace(/\b(Her|her)\b/g, match => match === "Her" ? "Him" : "him")
          .replace(/\b(girl|Girl|GIRL)\b/g, match => match === "Girl" ? "Boy" : match === "GIRL" ? "BOY" : "boy")
          .replace(/\b(woman|Woman|WOMAN)\b/g, match => match === "Woman" ? "Man" : match === "WOMAN" ? "MAN" : "man")
          .replace(/\b(lady|Lady|LADY)\b/g, match => match === "Lady" ? "Gentleman" : match === "LADY" ? "GENTLEMAN" : "gentleman")
          // Legacy lines sometimes use an object/possessive form as the subject,
          // e.g. "Him looks down". Correct it only before a recognizable predicate.
          .replace(/\b(Him|him|His|his)(?=\s+(?:am|is|are|was|were|has|have|had|does|do|did|can|could|will|would|should|must|might|may|looks?|looked|looking|seems?|appears?|stands?|stood|sits?|sat|walks?|walked|turns?|turned|smiles?|smiled|frowns?|frowned|glances?|glanced|stares?|stared|feels?|felt|tries|tried|starts?|started|begins?|began|keeps?|kept|remains?|remained|leans?|leaned|nods?|nodded|shakes?|shook|gasps?|gasped|sighs?|sighed|laughs?|laughed|cries|cried|struggles?|struggled|allows?|allowed)\b)/g,
            match => match === "Him" || match === "His" ? "He" : "he");
      }
      if (playerMale) {
        result = result
          .replace(/\b(Mistress|mistress)\b/g, match => match === "Mistress" ? "Master" : "master")
          .replace(/\b(Miss|miss|MISS)\b/g, match => match === "Miss" ? "Sir" : match === "MISS" ? "SIR" : "sir");
      } else {
        result = result.replace(/\b(Master|master)\b/g, match => match === "Master" ? "Mistress" : "mistress");
      }
      return result;
    };
    if (originalCharacterDialogSubstitution && !window.__bcShitNpcDialogSubstitutionWrapped) {
      window.CharacterDialogSubstitution = function (character, ...args) {
        if (character && character !== window.Player && character.ID !== 0 &&
            Array.isArray(character.Dialog)) {
          const npcMale = addonCharacterIsMale(character);
          // The player's body model is not a reliable gender indicator;
          // use the selected Pronouns appearance asset instead.
          const selection = window.CurrentModule === "Character" && window.CurrentScreen === "Appearance"
            ? window.CharacterAppearanceSelection : null;
          const playerCharacter = selection && selection.ID === 0 ? selection : window.Player;
          const playerMale = addonCharacterIsMale(playerCharacter);
          for (const line of character.Dialog) {
            if (!line || typeof line !== "object") continue;
            let originalText = addonNpcDialogOriginalText.get(line);
            if (!originalText) {
              originalText = { Option: line.Option, Result: line.Result };
              addonNpcDialogOriginalText.set(line, originalText);
            } else {
              // Restore the source wording before applying the current settings.
              line.Option = originalText.Option;
              line.Result = originalText.Result;
            }
            if (typeof line.Option === "string") {
              line.Option = addonConvertNpcDialogString(line.Option, npcMale, playerMale);
            }
            if (typeof line.Result === "string") {
              line.Result = addonConvertNpcDialogString(line.Result, npcMale, playerMale);
            }
          }
        }
        return originalCharacterDialogSubstitution.apply(this, [character, ...args]);
      };
      window.__bcShitNpcDialogSubstitutionWrapped = true;
    }

    // The appearance editor can operate on CharacterAppearanceSelection rather
    // than the Player object, so refresh based on the selected player character
    // and rebuild every cached NPC dialog, not only CurrentCharacter.
    const addonRefreshNpcDialogs = () => {
      if (typeof window.CharacterDialogSubstitution !== "function") return;
      const candidates = new Set();
      const addCandidate = character => {
        if (character && character !== window.Player && character.ID !== 0 &&
            Array.isArray(character.Dialog)) candidates.add(character);
      };
      if (Array.isArray(window.Character)) window.Character.forEach(addCandidate);
      if (Array.isArray(window.PrivateCharacter)) window.PrivateCharacter.forEach(addCandidate);
      addCandidate(window.CurrentCharacter);
      for (const npc of candidates) window.CharacterDialogSubstitution(npc);
    };

    // Selecting a pronoun can happen on the temporary appearance selection
    // object. Check both the real player and the current selection.
    if (originalCharacterAppearanceSetItem && !window.__bcShitNpcDialogPronounsRefreshWrapped) {
      window.CharacterAppearanceSetItem = function (character, group, ...args) {
        const result = originalCharacterAppearanceSetItem.apply(this, [character, group, ...args]);
        const groupName = typeof group === "string" ? group : group?.Name;
        const isPlayerSelection = character === window.Player ||
          (character && character.ID === 0 && character === window.CharacterAppearanceSelection);
        if (isPlayerSelection && groupName === "Pronouns") addonRefreshNpcDialogs();
        return result;
      };
      window.__bcShitNpcDialogPronounsRefreshWrapped = true;
    }

    // The appearance screen's confirmation/exit functions are the reliable
    // boundary: the selected appearance has been committed or restored here.
    if (originalCharacterAppearanceReady && !window.__bcShitNpcDialogAppearanceReadyWrapped) {
      window.CharacterAppearanceReady = function (...args) {
        const result = originalCharacterAppearanceReady.apply(this, args);
        addonRefreshNpcDialogs();
        return result;
      };
      window.__bcShitNpcDialogAppearanceReadyWrapped = true;
    }
    if (originalCharacterAppearanceExit && !window.__bcShitNpcDialogAppearanceExitWrapped) {
      window.CharacterAppearanceExit = function (...args) {
        const result = originalCharacterAppearanceExit.apply(this, args);
        addonRefreshNpcDialogs();
        return result;
      };
      window.__bcShitNpcDialogAppearanceExitWrapped = true;
    }

    // Keep the server-sync hook as a fallback for pronoun changes arriving
    // through an online appearance update.
    if (originalCharacterOnlineRefresh && !window.__bcShitNpcDialogOnlineRefreshWrapped) {
      window.CharacterOnlineRefresh = function (character, ...args) {
        const previousPronouns = character === window.Player
          ? addonPronounAssetName(character) : null;
        const result = originalCharacterOnlineRefresh.apply(this, [character, ...args]);
        if (character === window.Player &&
            previousPronouns !== addonPronounAssetName(character)) addonRefreshNpcDialogs();
        return result;
      };
      window.__bcShitNpcDialogOnlineRefreshWrapped = true;
    }
    const originalManagementClick = typeof window.ManagementClick === "function" ? window.ManagementClick : null;
    const originalPrivateLoadCharacter = typeof window.PrivateLoadCharacter === "function" ? window.PrivateLoadCharacter : null;

    // Apply the permission immediately before the game's own dialog click logic
    // checks whether the current NPC accepts restraint items.
    if (originalDialogClick) {
      window.DialogClick = function (...args) {
        addonEnableNpcItemAccess(window.CurrentCharacter);
        return originalDialogClick.apply(this, args);
      };
    }

    // Insta-Bind immediately completes restraint applications, removals, and
    // swaps through the game's normal completion callback. This preserves its
    // inventory updates, item wear, reactions, chat action, and dialog cleanup.
    if (typeof window.DialogStruggleStart === "function" &&
        typeof window.DialogStruggleStop === "function" &&
        !window.__bcShitInstaBindWrapped) {
      const originalDialogStruggleStart = window.DialogStruggleStart;
      window.DialogStruggleStart = function (character, action, previousItem, nextItem, ...args) {
        const result = originalDialogStruggleStart.apply(this, [character, action, previousItem, nextItem, ...args]);
        if (!addonInstaBindEnabled || (!previousItem && !nextItem)) return result;

        const strengthMinigameRunning = window.StruggleProgressCurrentMinigame === "Strength";
        const completion = {
          Progress: 100,
          PrevItem: previousItem,
          NextItem: nextItem,
          Skill: strengthMinigameRunning ? (Number(window.StruggleProgressSkill) || 0) : 0,
          Attempts: strengthMinigameRunning ? (Number(window.StruggleProgressStruggleCount) || 0) : 0,
          Interrupted: false,
          Auto: true
        };
        if (strengthMinigameRunning && typeof window.StruggleMinigameStop === "function") {
          window.StruggleMinigameStop();
        }
        window.DialogStruggleStop(character, "Strength", completion);
        return result;
      };
      window.__bcShitInstaBindWrapped = true;
    }

    // Counter-trigger for the game's DOM-based dialogue Exit button.
    // When an NPC dialogue is active, the top-right "Back to character"
    // control must remain usable even if a dialogue handoff leaves it disabled.
    const restoreNpcDialogExit = () => {
      const character = window.CurrentCharacter;
      if (!character || character.ID === 0) return;
      const buttons = document.querySelectorAll("button.dialog-menubar-button[name='Exit']");
      for (const button of buttons) {
        if (button.disabled || button.hasAttribute("disabled") ||
            button.getAttribute("aria-disabled") === "true") {
          button.disabled = false;
          button.removeAttribute("disabled");
          button.setAttribute("aria-disabled", "false");
          void 0;
        }
      }
    };
    // The game can disable the control asynchronously after the character
    // handoff. Observe the actual DOM state and immediately counter that change.
    const npcDialogExitObserver = new MutationObserver(restoreNpcDialogExit);
    npcDialogExitObserver.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled"]
    });
    // The game may still reject its own Exit callback based on DialogIntro(C)
    // even after the DOM disabled state is cleared. For this one navigation
    // button, route the user's click directly through the game's DialogLeave().
    const onNpcDialogExitClick = event => {
      const button = event.target instanceof Element
        ? event.target.closest("button.dialog-menubar-button[name='Exit']")
        : null;
      if (!button || !window.CurrentCharacter || window.CurrentCharacter.ID === 0) return;
      if (typeof window.DialogLeave !== "function") return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      window.DialogLeave();
    };
    document.addEventListener("click", onNpcDialogExitClick, true);
    restoreNpcDialogExit();


    const addonRunWithWalkAccess = (callback, thisArg, args) => {
      const player = window.Player;
      if (!player || typeof player.CanWalk !== "function") {
        return callback.apply(thisArg, args);
      }
      // Let the game's own Management code draw and handle its one native
      // Exit button. Temporarily satisfy only its CanWalk() gate, then restore
      // the exact original instance property/prototype behavior immediately.
      const hadOwnCanWalk = Object.prototype.hasOwnProperty.call(player, "CanWalk");
      const ownCanWalkDescriptor = hadOwnCanWalk
        ? Object.getOwnPropertyDescriptor(player, "CanWalk")
        : null;
      try {
        player.CanWalk = () => true;
        return callback.apply(thisArg, args);
      } finally {
        if (hadOwnCanWalk) {
          Object.defineProperty(player, "CanWalk", ownCanWalkDescriptor);
        } else {
          delete player.CanWalk;
        }
      }
    };
    if (originalManagementRun) {
      window.ManagementRun = function (...args) {
        return addonRunWithWalkAccess(originalManagementRun, this, args);
      };
    }
    if (originalManagementClick) {
      window.ManagementClick = function (...args) {
        const isExitClick = window.MouseX >= 1885 && window.MouseX < 1975 &&
          window.MouseY >= 25 && window.MouseY < 115;
        if (isExitClick) {
          return addonRunWithWalkAccess(originalManagementClick, this, args);
        }
        return originalManagementClick.apply(this, args);
      };
    }
    if (originalPrivateLoadCharacter) {
      window.PrivateLoadCharacter = function (...args) {
        const result = originalPrivateLoadCharacter.apply(this, args);
        if (addonTieAnyNpcEnabled && Array.isArray(window.PrivateCharacter)) {
          for (const character of window.PrivateCharacter) addonEnableNpcItemAccess(character);
        }
        return result;
      };
    }
    window.InformationSheetRun = function (...args) {
      const result = originalInformationSheetRun.apply(this, args);
      if (window.InformationSheetSelection?.ID === 0) {
        window.DrawButton(
          addonMenuButton.x, addonMenuButton.y,
          addonMenuButton.width, addonMenuButton.height,
          "Addon Settings", "White"
        );
      }
      // Also run for non-player selections so a previously visible money
      // hit-target is hidden immediately when the Information Sheet changes.
      addonUpdateMoneyEditorPosition();
      return result;
    };
    window.InformationSheetClick = function (...args) {
      const selection = window.InformationSheetSelection;
      if (selection?.ID === 0 &&
          window.MouseIn(addonMenuButton.x, addonMenuButton.y,
            addonMenuButton.width, addonMenuButton.height)) {
        openAddonMenu();
        return;
      }
      return originalInformationSheetClick.apply(this, args);
    };
    // R133 renders the Information Sheet skill bars as real DOM pips.
    // Delegate clicks to those elements instead of guessing canvas coordinates.
    const addonSkillPipClick = event => {
      if (!addonSlidersEnabled || window.InformationSheetSelection?.ID !== 0) return;
      const screen = document.querySelector("#information-sheet-screen");
      if (!screen || !screen.contains(event.target)) return;
      const pip = event.target?.closest?.(".information-sheet-pip");
      if (!pip || !screen.contains(pip)) return;
      const pips = pip.closest(".information-sheet-pips");
      const row = pip.closest(".information-sheet-skill");
      if (!pips || !row) return;

      const rows = Array.from(screen.querySelectorAll(".information-sheet-skill"));
      const rowIndex = rows.indexOf(row);
      const pipElements = Array.from(pips.querySelectorAll(":scope > .information-sheet-pip"));
      const levelIndex = pipElements.indexOf(pip);
      const selection = window.InformationSheetSelection;
      const validTypes = Array.isArray(window.SkillValidSkills) ? window.SkillValidSkills : [];
      const skills = Array.isArray(selection?.Skill)
        ? selection.Skill.filter(skill => skill && validTypes.includes(skill.Type))
        : [];
      // The game's skill data order is not the same as the visual Information Sheet order.
      // Match the visible row label to the internal skill type instead of using rowIndex.
      const normalizeSkillLabel = value => String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
      const rowLabel = normalizeSkillLabel(row.innerText || row.textContent);
      const skill = skills.find(candidate => {
        const typeLabel = normalizeSkillLabel(candidate.Type);
        return typeLabel && rowLabel.includes(typeLabel);
      });

      if (rowIndex < 0 || levelIndex < 0 || !skill ||
          typeof window.SkillChange !== "function") {
        if (!window.__bcShitSkillPipDiagnosticShown) {
          window.__bcShitSkillPipDiagnosticShown = true;
          void 0;
        }
        return;
      }

      const level = levelIndex + 1;
      event.preventDefault();
      event.stopImmediatePropagation();
      const readSkillState = () => {
        const skills = window.Player?.Skill;
        if (Array.isArray(skills)) {
          const entry = skills.find(item => item?.Type === skill.Type);
          return entry ? { ...entry } : { skillArray: skills };
        }
        return skills && typeof skills === "object"
          ? { direct: skills[skill.Type], record: skills }
          : skills;
      };
      const before = readSkillState();
      let result;
      try {
        result = window.SkillChange(window.Player, skill.Type, level, 0, true);
      } catch (error) {
        void 0;
        return;
      }
      const after = readSkillState();
      // R133's DOM Information Sheet is reloaded from the character data.
      // InformationSheetRun is the legacy screen runner and does not rebuild the DOM pips.
      if (typeof window.InformationSheetLoadCharacter === "function") {
        window.InformationSheetLoadCharacter(window.Player);
      }
      void 0;
    };
    // Reputation values are editable from the DOM Information Sheet while Sliders are enabled.
    // The visible labels are localized/descriptive, so map them explicitly to game reputation types.
    const addonReputationTypes = new Map([
      ["d/s dominant", "Dominant"],
      ["d/s submissive", "Dominant"],
      ["asylum nurse", "Asylum"],
      ["asylum patient", "Asylum"],
      ["gambling hall", "Gambling"],
      ["house vincula", "HouseVincula"],
      ["kidnappers league", "Kidnap"],
      ["larp battles", "LARP"],
      ["maid sorority", "Maid"]
    ]);
    // The money line is canvas-rendered. Use the user's measured screenshot coordinates
    // (canvas approximately 1915x955; money top-left 615x157; target 100x30)
    // as normalized canvas percentages instead of relying on DrawTextFit interception.
    let addonMoneyEditButton = null;
    let addonMoneyEditInput = null;
    const addonGetMainCanvas = () => window.MainCanvas?.canvas || document.getElementById("MainCanvas");
    const addonIsPlayerInformationSheetVisible = () => {
      // The transparent money hit-target must only exist on the player's
      // actual Information Sheet screen, not merely while its DOM is mounted.
      if (window.CurrentScreen !== "InformationSheet" || window.ScreenIsLoading) return false;
      if (window.InformationSheetSelection?.ID !== 0) return false;
      const screen = document.querySelector("#information-sheet-screen");
      if (!screen || !screen.isConnected || screen.getClientRects().length === 0) return false;
      const style = window.getComputedStyle(screen);
      return style.display !== "none" && style.visibility !== "hidden" &&
        Number(style.opacity || 1) !== 0;
    };
    const addonUpdateMoneyEditorPosition = () => {
      const canvas = addonGetMainCanvas();
      const rect = canvas?.getBoundingClientRect();
      if (!addonMoneyEditButton || !canvas || !rect?.width || !rect?.height) {
        if (addonMoneyEditButton) addonMoneyEditButton.style.display = "none";
        return;
      }
      if (!addonSlidersEnabled || !addonIsPlayerInformationSheetVisible()) {
        addonMoneyEditButton.style.display = "none";
        if (addonMoneyEditInput) addonMoneyEditInput.remove();
        addonMoneyEditInput = null;
        return;
      }
      const left = rect.left + rect.width * (615 / 1915);
      const top = rect.top + rect.height * (157 / 955);
      const width = rect.width * (300 / 1915);
      const height = rect.height * (30 / 955);
      Object.assign(addonMoneyEditButton.style, {
        display: "block",
        left: left + "px",
        top: top + "px",
        width: width + "px",
        height: height + "px"
      });
      if (addonMoneyEditInput) {
        Object.assign(addonMoneyEditInput.style, {
          left: left + "px",
          top: top + "px",
          width: Math.max(width, 100) + "px",
          height: Math.max(height, 30) + "px"
        });
      }
    };
    const addonEnsureMoneyEditButton = () => {
      if (addonMoneyEditButton) return;
      addonMoneyEditButton = document.createElement("button");
      addonMoneyEditButton.type = "button";
      addonMoneyEditButton.setAttribute("aria-label", "Edit player money");
      addonMoneyEditButton.title = "Edit player money";
      Object.assign(addonMoneyEditButton.style, {
        position: "fixed", zIndex: "100000", display: "none",
        padding: "0", margin: "0", border: "0",
        background: "transparent", color: "transparent",
        cursor: "text", pointerEvents: "auto"
      });
      addonMoneyEditButton.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        if (!addonSlidersEnabled || !addonIsPlayerInformationSheetVisible()) return;
        const player = window.Player;
        const current = Number(player?.Money);
        if (!Number.isSafeInteger(current) || current < 0) return;
        if (addonMoneyEditInput) addonMoneyEditInput.remove();
        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "1";
        input.value = String(current);
        input.setAttribute("aria-label", "Player money");
        Object.assign(input.style, {
          position: "fixed", zIndex: "100001", boxSizing: "border-box",
          padding: "2px 8px", border: "2px solid #555",
          borderRadius: "4px", background: "#fff", color: "#111",
          font: "18px Arial, sans-serif", textAlign: "left"
        });
        let inputFinished = false;
        const onBlur = () => cancel();
        const cancel = () => {
          if (inputFinished) return;
          inputFinished = true;
          input.removeEventListener("blur", onBlur);
          if (addonMoneyEditInput === input) addonMoneyEditInput = null;
          // Removing a focused input can synchronously fire blur. Make cleanup
          // idempotent and only detach it if it is still attached.
          if (input.parentNode) input.parentNode.removeChild(input);
        };
        const apply = () => {
          const target = Number(input.value);
          if (!Number.isSafeInteger(target) || target < 0) {
            input.setCustomValidity("Enter a non-negative whole number.");
            input.reportValidity();
            return;
          }
          try {
            player.Money = target;
            if (typeof window.ServerPlayerSync === "function") window.ServerPlayerSync();
            void 0;
            cancel();
            if (typeof window.InformationSheetLoadCharacter === "function") {
              window.InformationSheetLoadCharacter(window.Player);
            }
          } catch (error) {
            player.Money = current;
            void 0;
            cancel();
          }
        };
        input.addEventListener("keydown", event => {
          if (event.key === "Enter") { event.preventDefault(); apply(); }
          else if (event.key === "Escape") { event.preventDefault(); cancel(); }
        });
        input.addEventListener("blur", onBlur);
        document.body.appendChild(input);
        addonMoneyEditInput = input;
        addonUpdateMoneyEditorPosition();
        input.focus();
        input.select();
      });
      document.body.appendChild(addonMoneyEditButton);
    };
    addonEnsureMoneyEditButton();

    // CommonSetScreen is the game's central screen-transition function.
    // Recheck the editor after each completed transition so its transparent
    // hit-target cannot remain over the money coordinates on unrelated screens.
    const originalCommonSetScreen = typeof window.CommonSetScreen === "function"
      ? window.CommonSetScreen
      : null;
    if (originalCommonSetScreen) {
      window.CommonSetScreen = async function (...args) {
        try {
          return await originalCommonSetScreen.apply(this, args);
        } finally {
          addonUpdateMoneyEditorPosition();
        }
      };
      restores.push(() => {
        if (window.CommonSetScreen !== originalCommonSetScreen) {
          window.CommonSetScreen = originalCommonSetScreen;
        }
      });
    }

    restores.push(() => {
      addonMoneyEditButton?.remove();
      addonMoneyEditInput?.remove();
    });

    const addonReputationValueClick = event => {
      if (!addonSlidersEnabled || window.InformationSheetSelection?.ID !== 0) return;
      const screen = document.querySelector("#information-sheet-screen");
      if (!screen || !screen.contains(event.target)) return;
      const valueElement = event.target?.closest?.(".information-sheet-area-reputation .information-sheet-stat-value");
      if (!valueElement || !screen.contains(valueElement) || valueElement.querySelector("input")) return;
      const row = valueElement.closest(".information-sheet-stat");
      const label = row?.querySelector(".information-sheet-stat-label")?.textContent
        ?.trim().toLowerCase().replace(/\s*[—–-]\s*/g, " ").replace(/\s+/g, " ");
      const reputationType = addonReputationTypes.get(label) || (/^d\/s\b/.test(label || "") ? "Dominant" : undefined);
      const player = window.Player;
      let current;
      if (reputationType && typeof window.ReputationCharacterGet === "function") {
        try {
          current = window.ReputationCharacterGet(player, reputationType);
        } catch (error) {
          void 0;
        }
      }
      if (!Number.isFinite(Number(current))) {
        current = player?.Reputation?.find(rep => rep?.Type === reputationType)?.Value;
      }
      if (!reputationType || !Number.isFinite(Number(current))) {
        void 0;
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const originalText = valueElement.textContent;
      const input = document.createElement("input");
      input.type = "number";
      input.min = "-100";
      input.max = "100";
      input.step = "1";
      input.value = String(Number(current));
      input.setAttribute("aria-label", "Set " + (row.querySelector(".information-sheet-stat-label")?.textContent || "reputation"));
      Object.assign(input.style, {
        boxSizing: "border-box", width: "5.5em", maxWidth: "100%",
        padding: "1px 3px", margin: "0", border: "1px solid currentColor",
        borderRadius: "3px", background: "var(--information-sheet-background, #fff)",
        color: "inherit", font: "inherit", textAlign: "inherit"
      });
      valueElement.textContent = "";
      valueElement.appendChild(input);
      const cancel = () => {
        if (valueElement.contains(input)) valueElement.textContent = originalText;
      };
      input.addEventListener("keydown", keyEvent => {
        if (keyEvent.key === "Escape") {
          keyEvent.preventDefault();
          keyEvent.stopPropagation();
          cancel();
          return;
        }
        if (keyEvent.key !== "Enter") return;
        keyEvent.preventDefault();
        keyEvent.stopPropagation();
        const target = Number(input.value);
        if (!Number.isInteger(target) || target < -100 || target > 100) {
          input.setCustomValidity("Enter a whole number from -100 to 100.");
          input.reportValidity();
          input.addEventListener("input", () => input.setCustomValidity(""), { once: true });
          return;
        }
        if (typeof window.ReputationChange !== "function") {
          void 0;
          cancel();
          return;
        }
        try {
          const difference = target - Number(current);
          if (difference !== 0) window.ReputationChange(reputationType, difference, true);
          if (typeof window.InformationSheetLoadCharacter === "function") {
            window.InformationSheetLoadCharacter(window.Player);
          } else {
            valueElement.textContent = String(target);
          }
          void 0;
        } catch (error) {
          void 0;
          cancel();
        }
      });
      input.addEventListener("blur", cancel, { once: true });
      input.focus();
      input.select();
    };
    document.addEventListener("click", addonReputationValueClick, true);
    document.addEventListener("click", addonSkillPipClick, true);
    restores.push(() => {
      document.removeEventListener("click", addonSkillPipClick, true);
      document.removeEventListener("click", addonReputationValueClick, true);
      delete window.__bcShitSkillPipDiagnosticShown;
    });
    window.__bcShitSettingsMenuInstalled = true;
    restores.push(() => {
      closeAddonMenu();
      window.InformationSheetRun = originalInformationSheetRun;
      window.InformationSheetClick = originalInformationSheetClick;
      if (originalDialogClick) window.DialogClick = originalDialogClick;
      if (originalCharacterDialogSubstitution) {
        window.CharacterDialogSubstitution = originalCharacterDialogSubstitution;
        delete window.__bcShitNpcDialogSubstitutionWrapped;
      }
      if (originalCharacterAppearanceSetItem) {
        window.CharacterAppearanceSetItem = originalCharacterAppearanceSetItem;
        delete window.__bcShitNpcDialogPronounsRefreshWrapped;
      }
      if (originalCharacterOnlineRefresh) {
        window.CharacterOnlineRefresh = originalCharacterOnlineRefresh;
        delete window.__bcShitNpcDialogOnlineRefreshWrapped;
      }
      if (originalCharacterAppearanceReady) {
        window.CharacterAppearanceReady = originalCharacterAppearanceReady;
        delete window.__bcShitNpcDialogAppearanceReadyWrapped;
      }
      if (originalCharacterAppearanceExit) {
        window.CharacterAppearanceExit = originalCharacterAppearanceExit;
        delete window.__bcShitNpcDialogAppearanceExitWrapped;
      }
      if (originalManagementRun) window.ManagementRun = originalManagementRun;
      if (originalManagementClick) window.ManagementClick = originalManagementClick;
      if (originalPrivateLoadCharacter) window.PrivateLoadCharacter = originalPrivateLoadCharacter;
      npcDialogExitObserver.disconnect();
      document.removeEventListener("click", onNpcDialogExitClick, true);
      addonSetTieAnyNpc(false);
      addonSetUnrestrict(false);
      delete window.__bcShitSettingsMenuInstalled;
    });
  } else {
    void 0;
  }

  window.__bcShitHeadTailsInstalled = true;
  window.__restoreBCShitHeadTails = () => {
    restores.reverse().forEach(restore => restore());
    delete window.__bcShitHeadTailsInstalled;
    delete window.__restoreBCShitHeadTails;
    void 0;
  };

  alert("Addon Loaded.");
})();

// Register Chip using the three committed sprites.
(async () => {
  "use strict";
  const itemName = "Chip";
  const description = "Chip";
  const spriteRoot = "https://cdn.jsdelivr.net/gh/darthswimfoot/BC-Shit@e18f32e4bc12b84a49743a9c237579533855d462/sprites/";
  const mainTextureUrl = spriteRoot + "Chip.png";
  const overlayTextureUrl = spriteRoot + "Chip2.png";
  const previewTextureUrl = spriteRoot + "ChipIcon.png";

  if (window.__bcShitChipInstalled || window.__bcShitChipInstalling) return;
  window.__bcShitChipInstalling = true;

  try {
    const waitForGame = async () => {
      const started = Date.now();
      while (Date.now() - started < 30000) {
        const groupDef = window.AssetFemale3DCG?.find(group => group?.Group === "ItemNeck");
        const group = window.AssetGroupGet?.("Female3DCG", "ItemNeck");
        const template = window.AssetGet?.("Female3DCG", "ItemNeck", "LeatherCollar");
        let imageCacheClass;
        try { if (typeof ImageCache === "function") imageCacheClass = ImageCache; } catch {}
        let previewRendererAvailable = false;
        try {
          previewRendererAvailable =
            typeof DrawAssetPreview === "function" &&
            typeof DrawPreviewBox === "function" &&
            typeof CharacterAppearanceItemIsHidden === "function";
        } catch {}
        if (groupDef && group && template?.Layer?.length &&
            typeof window.AssetAdd === "function" &&
            typeof window.InventoryItemCreate === "function" &&
            typeof window.ElementButton?.CreateForAsset === "function" &&
            typeof imageCacheClass?.prototype?.get === "function" &&
            typeof DrawImageCache !== "undefined" &&
            typeof DrawImageCache?.get === "function" &&
            previewRendererAvailable) {
          return { groupDef, group, template, imageCacheClass };
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return null;
    };

    const game = await waitForGame();
    if (!game) return;

    // R134 dialog item buttons build their preview URL directly inside
    // ElementButton.CreateForAsset, bypassing AssetGetPreviewPath and the
    // canvas preview renderers. Supply the custom icon at that source.
    const elementButton = window.ElementButton;
    const originalCreateForAsset = elementButton?.CreateForAsset;
    if (typeof originalCreateForAsset !== "function") {
      throw new Error("The game's asset-button factory is unavailable.");
    }
    if (!originalCreateForAsset.__bcShitChipHook) {
      const wrappedCreateForAsset = function (idPrefix, asset, character, onClick, options = null, htmlOptions = null) {
        const targetAsset = asset && typeof asset === "object" && "Asset" in asset
          ? asset.Asset
          : asset;
        if (targetAsset?.Name === itemName &&
            (targetAsset.Group?.Name === "ItemNeck" || targetAsset.DynamicGroupName === "ItemNeck")) {
          options = { ...(options ?? {}), image: previewTextureUrl };
        }
        return originalCreateForAsset.call(this, idPrefix, asset, character, onClick, options, htmlOptions);
      };
      Object.defineProperty(wrappedCreateForAsset, "__bcShitChipHook", { value: true });
      elementButton.CreateForAsset = wrappedCreateForAsset;
    }

    // Redirect the game's own preview-directory resolver for this asset.
    // DrawAssetPreview appends "/Chip.png" to the returned directory.
    const originalAssetGetPreviewPath = AssetGetPreviewPath;
    if (typeof originalAssetGetPreviewPath !== "function") {
      throw new Error("The game's AssetGetPreviewPath function is unavailable.");
    }
    if (!originalAssetGetPreviewPath.__bcShitChipHook) {
      const wrappedAssetGetPreviewPath = function (asset) {
        if (asset?.Name === itemName) return spriteRoot.slice(0, -1);
        return originalAssetGetPreviewPath.call(this, asset);
      };
      Object.defineProperty(wrappedAssetGetPreviewPath, "__bcShitChipHook", { value: true });
      AssetGetPreviewPath = wrappedAssetGetPreviewPath;
    }

    const mapChipImage = url => {
      if (typeof url !== "string") return url;
      // The custom sprite files themselves are already the correct targets.
      if (url.startsWith(spriteRoot)) return url;
      const path = url.split("?")[0].toLowerCase();
      if (!path.includes(itemName.toLowerCase())) return url;
      if (path.includes("/preview/")) {
        return previewTextureUrl;
      }
      if (path.includes("overlay")) return overlayTextureUrl;
      return mainTextureUrl;
    };

    // R134 routes image downloads through CommonFetch, which owns the
    // ImageCache request/retry path. Rewrite the URL here, before that loader
    // builds its request; replacing window.fetch is too late for this path.
    let originalCommonFetch;
    try { originalCommonFetch = CommonFetch; } catch {}
    if (typeof originalCommonFetch === "function" && !originalCommonFetch.__bcShitChipHook) {
      const wrappedCommonFetch = function (input, options) {
        const requestUrl = typeof input === "string" || input instanceof URL
          ? String(input)
          : input instanceof Request ? input.url : "";
        const mappedUrl = mapChipImage(requestUrl);
        if (mappedUrl === requestUrl) return originalCommonFetch.call(this, input, options);

        const conditionalHeaders = [
          "if-match", "if-none-match", "if-modified-since",
          "if-unmodified-since", "if-range"
        ];
        const headers = new Headers(input instanceof Request ? input.headers : options?.headers);
        for (const name of conditionalHeaders) headers.delete(name);

        let mappedRequest;
        try {
          mappedRequest = new Request(mappedUrl, {
            method: input instanceof Request ? input.method : "GET",
            headers,
            signal: input instanceof Request ? input.signal : undefined,
            redirect: input instanceof Request ? input.redirect : "follow",
            mode: "cors",
            credentials: "omit",
            cache: "no-store"
          });
        } catch {
          return originalCommonFetch.call(this, mappedUrl, options);
        }
        return originalCommonFetch.call(this, mappedRequest);
      };
      Object.defineProperty(wrappedCommonFetch, "__bcShitChipHook", { value: true });
      CommonFetch = wrappedCommonFetch;
      window.CommonFetch = wrappedCommonFetch;
    }

    // R134's ImageCache fetches image bytes before decoding them. Intercept
    // fetch itself; changing Image.src alone cannot redirect that request.
    if (!window.__bcShitChipFetchHook) {
      const originalFetch = window.fetch;
      window.fetch = function (input, init) {
        const requestUrl = typeof input === "string" ? input
          : input && typeof input.url === "string" ? input.url : "";
        const mappedUrl = mapChipImage(requestUrl);
        if (mappedUrl === requestUrl) return originalFetch.call(this, input, init);
        // The game's same-origin image request cannot be reused unchanged
        // for jsDelivr. Build a fresh CORS request and preserve the relevant
        // request metadata without carrying over its restrictive mode.
        const requestOptions = input instanceof Request
          ? {
              method: input.method,
              headers: input.headers,
              signal: input.signal,
              redirect: input.redirect
            }
          : {};
        return originalFetch.call(this, mappedUrl, {
          ...requestOptions,
          ...(init || {}),
          mode: "cors",
          credentials: "omit",
          cache: "no-store"
        });
      };
      window.__bcShitChipFetchHook = true;
    }

    // DrawAssetPreview constructs a game-hosted path internally. Replace that
    // renderer for this one asset so ChipIcon.png is passed directly to the
    // normal preview-box renderer; every other asset keeps the native renderer.
    let originalDrawAssetPreview;
    try { originalDrawAssetPreview = DrawAssetPreview; } catch {}
    if (typeof originalDrawAssetPreview !== "function") {
      throw new Error("The native asset preview renderer is unavailable.");
    }
    if (!originalDrawAssetPreview.__bcShitChipHook) {
      const wrappedDrawAssetPreview = function (X, Y, A, Options) {
        if (!A || A.Name !== itemName) {
          return originalDrawAssetPreview.call(this, X, Y, A, Options);
        }
        const {
          C, Description, Background, Foreground, Vibrating, Border, Hover,
          HoverBackground, Disabled, Icons, Width, Height
        } = (Options || {});
        let path = previewTextureUrl;
        if (CharacterAppearanceItemIsHidden(A.Name, A.DynamicGroupName || A.Group.Name)) {
          path = "Icons/HiddenItem.png";
        }
        const resolvedDescription = Description == null
          ? (C ? A.DynamicDescription(C) : A.Description)
          : Description;
        return DrawPreviewBox(X, Y, path, resolvedDescription, {
          Background, Foreground, Vibrating, Border, Hover, HoverBackground,
          Disabled, Icons, Width, Height
        });
      };
      Object.defineProperty(wrappedDrawAssetPreview, "__bcShitChipHook", { value: true });
      DrawAssetPreview = wrappedDrawAssetPreview;
    }

    // DrawItemPreview may retain the game's original DrawAssetPreview function,
    // so intercept the shared DrawPreviewBox boundary that renderer calls.
    const originalDrawPreviewBox = window.DrawPreviewBox;
    if (typeof originalDrawPreviewBox !== "function") {
      throw new Error("The game's DrawPreviewBox function is unavailable.");
    }
    if (!originalDrawPreviewBox.__bcShitChipHook) {
      const wrappedDrawPreviewBox = function (X, Y, path, Description, Options) {
        return originalDrawPreviewBox.call(this, X, Y, mapChipImage(path), Description, Options);
      };
      Object.defineProperty(wrappedDrawPreviewBox, "__bcShitChipHook", { value: true });
      window.DrawPreviewBox = wrappedDrawPreviewBox;
    }

    // DrawPreviewBox ultimately hands the preview path to DrawImageResize.
    // Redirect at this final drawing boundary so the request is fixed even if
    // DrawItemPreview retains a reference to the game's original preview code.
    const originalDrawImageResize = window.DrawImageResize;
    if (typeof originalDrawImageResize !== "function") {
      throw new Error("The game's DrawImageResize function is unavailable.");
    }
    if (!originalDrawImageResize.__bcShitChipHook) {
      const wrappedDrawImageResize = function (path, ...args) {
        return originalDrawImageResize.call(this, mapChipImage(path), ...args);
      };
      Object.defineProperty(wrappedDrawImageResize, "__bcShitChipHook", { value: true });
      window.DrawImageResize = wrappedDrawImageResize;
    }

    // Verify that all three exact, commit-pinned files load before adding the
    // asset to the game's selectable collar list.
    const preloadImage = url => new Promise((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      let settled = false;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        callback(value);
      };
      const timeout = setTimeout(() => finish(reject, new Error("Timed out loading " + url)), 15000);
      image.onload = () => {
        if (image.naturalWidth > 0 && image.naturalHeight > 0) finish(resolve, image);
        else finish(reject, new Error("Image decoded with empty dimensions: " + url));
      };
      image.onerror = () => finish(reject, new Error("Image failed to load: " + url));
      image.src = url;
    });

    const [mainSpriteImage, overlaySpriteImage, previewSpriteImage] = await Promise.all([mainTextureUrl, overlayTextureUrl, previewTextureUrl].map(preloadImage));

    const { groupDef, group, template } = game;
    const templateEntry = groupDef.Asset?.find(entry =>
      (typeof entry === "string" && entry === "LeatherCollar") ||
      (entry && typeof entry === "object" && entry.Name === "LeatherCollar")
    );
    const rawTemplate = typeof templateEntry === "string"
      ? { Name: templateEntry }
      : templateEntry ? { ...templateEntry } : { Name: "LeatherCollar" };

    if (!window.AssetGet("Female3DCG", "ItemNeck", itemName)) {
      const templateLayer = template.Layer[0];
      // R134 positions rendered images through each layer's DrawingTop map.
      // Asset.Top is not used by the drawing pass after asset layers are flattened.
      const offsetDrawingTop = drawingTop => {
        if (drawingTop && typeof drawingTop === "object") {
          return Object.fromEntries(Object.entries(drawingTop).map(([pose, value]) =>
            [pose, Number.isFinite(value) ? value - 119 : value]
          ));
        }
        return drawingTop;
      };
      const collarLayers = [
        { ...templateLayer, Name: "Main", Priority: 50, HasType: false, DrawingTop: offsetDrawingTop(templateLayer.DrawingTop) },
        { ...templateLayer, Name: "Overlay", Priority: 51, HasType: false, DrawingTop: offsetDrawingTop(templateLayer.DrawingTop) }
      ];
      const assetData = {
        ...rawTemplate,
        Name: itemName,
        Description: description,
        DescriptionPlural: description,
        Value: 0,
        Random: false,
        DefaultColor: ["#4D4D4D", "#FF0000"],
        Layer: collarLayers
      };
      // The collar is free and added locally; never inherit LeatherCollar's
      // inventory identifier, which belongs to the native asset.
      delete assetData.InventoryID;
      window.AssetAdd(group, assetData, window.AssetFemale3DCGExtended, groupDef);
    }

    const registeredAsset = window.AssetGet("Female3DCG", "ItemNeck", itemName);
    if (!registeredAsset) {
      throw new Error("AssetAdd completed but Chip was not present in AssetGet.");
    }
    registeredAsset.Description = description;
    registeredAsset.DescriptionPlural = description;
    registeredAsset.DefaultColor = ["#4D4D4D", "#FF0000"];
    // Apply the physical vertical offset to the actual rendered layer coordinates.
    const offsetDrawingTop = drawingTop => {
      if (drawingTop && typeof drawingTop === "object") {
        return Object.fromEntries(Object.entries(drawingTop).map(([pose, value]) =>
          [pose, Number.isFinite(value) ? value - 119 : value]
        ));
      }
      return drawingTop;
    };
    registeredAsset.Layer?.forEach((layer, index) => {
      if (!layer) return;
      layer.Priority = index === 0 ? 50 : index === 1 ? 51 : layer.Priority;
      layer.DrawingTop = offsetDrawingTop(template.Layer[0].DrawingTop);
    });


    // Supply the display names locally; no extra translation or sprite files
    // are required for this mod-added item or its two color layers.
    const textValues = {
      [itemName]: description,
      ["ItemNeck" + itemName]: description,
      ["AssetItemNeck" + itemName]: description,
      [itemName + "Main"]: "Main",
      ["ItemNeck" + itemName + "Main"]: "Main",
      [itemName + "Overlay"]: "Overlay",
      ["ItemNeck" + itemName + "Overlay"]: "Overlay"
    };
    if (typeof window.TextGet === "function" && !window.__bcShitChipTextGetHook) {
      const originalTextGet = window.TextGet;
      window.TextGet = function (key, ...args) {
        if (typeof key === "string" && Object.prototype.hasOwnProperty.call(textValues, key)) {
          return textValues[key];
        }
        return originalTextGet.call(this, key, ...args);
      };
      window.__bcShitChipTextGetHook = true;
    }
    let textCacheClass;
    try { if (typeof TextCache === "function") textCacheClass = TextCache; } catch {}
    if (textCacheClass?.prototype && typeof textCacheClass.prototype.get === "function" &&
        !textCacheClass.prototype.__bcShitChipHook) {
      const originalGet = textCacheClass.prototype.get;
      textCacheClass.prototype.get = function (key, ...args) {
        if (typeof key === "string" && Object.prototype.hasOwnProperty.call(textValues, key)) {
          return textValues[key];
        }
        return originalGet.call(this, key, ...args);
      };
      Object.defineProperty(textCacheClass.prototype, "__bcShitChipHook", { value: true });
    }
    let layerNames;
    try { if (typeof ItemColorLayerNames !== "undefined") layerNames = ItemColorLayerNames; } catch {}
    layerNames ||= window.ItemColorLayerNames;
    if (layerNames?.cache) {
      layerNames.cache[itemName + "Main"] = "Main";
      layerNames.cache["ItemNeck" + itemName + "Main"] = "Main";
      layerNames.cache[itemName + "Overlay"] = "Overlay";
      layerNames.cache["ItemNeck" + itemName + "Overlay"] = "Overlay";
    }

    // Registration and inventory ownership are separate in Bondage Club.
    // Add exactly one copy to the player's ItemNeck inventory on load.
    const inventoryStarted = Date.now();
    while ((!window.Player || !Array.isArray(window.Player.Inventory) ||
            typeof window.InventoryItemCreate !== "function") &&
           Date.now() - inventoryStarted < 20000) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const player = window.Player;
    if (!player || !Array.isArray(player.Inventory) ||
        typeof window.InventoryItemCreate !== "function") {
      throw new Error("Chip registered, but the player's inventory was not ready.");
    }
    const alreadyOwned = player.Inventory.some(item =>
      item && item.Name === itemName && item.Group === "ItemNeck"
    );
    if (!alreadyOwned) {
      // InventoryAdd calls InventoryAvailable first. For Value: 0 assets that
      // function returns true even when the player does not own the item, so
      // InventoryAdd silently refuses to create the inventory entry. Create
      // the registered asset's inventory item directly instead.
      const inventoryItem = window.InventoryItemCreate(player, "ItemNeck", itemName);
      if (!inventoryItem) {
        throw new Error("Could not create the Chip inventory item from its registered asset.");
      }
      player.Inventory.push(inventoryItem);
      if (typeof window.ServerPlayerInventorySync === "function") {
        window.ServerPlayerInventorySync();
      }
    }
    if (!player.Inventory.some(item => item && item.Name === itemName && item.Group === "ItemNeck")) {
      throw new Error("Chip inventory entry was not retained.");
    }

    window.__bcShitChipInstalled = true;
    player.MustDraw = true;
    if (typeof window.CharacterLoadCanvasAll === "function") {
      try { window.CharacterLoadCanvasAll(); } catch (error) {
        void error;
      }
    }

  } catch (error) {
    void error;
  } finally {
    delete window.__bcShitChipInstalling;
  }
})();


// NPC challenge fights: use the game's native Kidnap minigame.
(() => {
  "use strict";
  if (window.__bcShitChallengeFightInstalled) return;

  const entryFlag = "BCShitChallengeFight";
  const stateKey = "__bcShitChallengeFightState";
  const originalCharacterSetCurrent =
    typeof window.CharacterSetCurrent === "function" ? window.CharacterSetCurrent : null;
  const originalCharacterBuildDialog =
    typeof window.CharacterBuildDialog === "function" ? window.CharacterBuildDialog : null;

  const isChallengeNpcEligible = character => {
    if (!character || character === window.Player || character.ID === 0) return false;
    if (window.CurrentModule !== "Room" || !window.CurrentScreen ||
        window.CurrentScreen === "Private" || window.CurrentScreen === "KidnapLeague") return false;
    if (Array.isArray(window.PrivateCharacter) && window.PrivateCharacter.includes(character)) return false;
    const accountName = String(character.AccountName || "");
    if (!accountName.startsWith("NPC_") || /Random/i.test(accountName) ||
        /^NPC_Private_/i.test(accountName)) return false;
    if (character.Stage === "BCShitMindControl" ||
        character.Dialog?.some(entry => entry?.BCShitMindControl)) return false;
    if (character.IsOwnedByPlayer?.() || character.Owner === window.Player?.Name) return false;
    return !character.AllowItem;
  };

  const syncChallengeDialog = character => {
    if (!character || !Array.isArray(character.Dialog)) return;
    const originalEntries = character.Dialog.filter(entry => !entry?.[entryFlag]);
    character.Dialog = originalEntries;
    if (!isChallengeNpcEligible(character)) return;

    const stages = new Set(originalEntries
      .map(entry => entry?.Stage)
      .filter(stage => stage != null && String(stage) !== ""));
    if (character.Stage != null && String(character.Stage) !== "") stages.add(character.Stage);
    for (const stage of stages) {
      character.Dialog.push({
        Stage: String(stage),
        Option: "(Challenge to a fight.)",
        Result: "...",
        NextStage: String(stage),
        Function: "DialogBCShitChallengeFightStart()",
        Prerequisite: "DialogBCShitChallengeFightCanShow()",
        [entryFlag]: true
      });
    }
  };

  window.DialogBCShitChallengeFightCanShow = () =>
    isChallengeNpcEligible(window.CurrentCharacter);

  window.DialogBCShitChallengeFightStart = () => {
    const character = window.CurrentCharacter;
    if (!isChallengeNpcEligible(character) ||
        typeof window.KidnapStart !== "function") return;
    const room = window.CurrentScreen;
    const background = window[room + "Background"] || room;
    window[stateKey] = { character, room };
    window.KidnapStart(character, background, 5, window.DialogBCShitChallengeFightEnd);
  };

  window.DialogBCShitChallengeFightEnd = () => {
    const state = window[stateKey];
    if (!state) return;
    delete window[stateKey];

    const character = state.character;
    const won = window.KidnapVictory === true;
    if (won && character) {
      character.AllowItem = true;
      character.MustDraw = true;
      if (typeof window.CharacterRefresh === "function") {
        window.CharacterRefresh(character, false);
      }
    }

    if (typeof window.CommonSetScreen === "function") {
      window.CommonSetScreen("Room", state.room);
    }
    if (character && typeof window.CharacterSetCurrent === "function") {
      window.CharacterSetCurrent(character);
      if (typeof window.CharacterRefreshDialog === "function") {
        window.CharacterRefreshDialog(character);
      }
      if (typeof window.DialogChangeMode === "function") {
        window.DialogChangeMode("dialog");
      }
    }
  };

  if (originalCharacterBuildDialog) {
    window.CharacterBuildDialog = function (character, ...args) {
      const result = originalCharacterBuildDialog.apply(this, [character, ...args]);
      syncChallengeDialog(character);
      return result;
    };
  }

  if (originalCharacterSetCurrent) {
    window.CharacterSetCurrent = function (character, ...args) {
      const result = originalCharacterSetCurrent.apply(this, [character, ...args]);
      syncChallengeDialog(character);
      return result;
    };
  }

  window.__bcShitChallengeFightInstalled = true;
})();


// Club Management: alter the slave's own options when the Mistress is restrained.
(() => {
  "use strict";
  if (window.__bcShitManagementSlaveOptionsInstalled) return;

  const mistressIsRestrained = () => {
    const mistress = window.ManagementMistress;
    return !!(mistress && typeof mistress.CanInteract === "function" &&
      !mistress.CanInteract() && window.ManagementSub);
  };

  window.DialogBCShitManagementMistressRestrained = mistressIsRestrained;

  window.DialogBCShitManagementReleaseSlave = () => {
    if (!mistressIsRestrained()) return;
    const slave = window.ManagementSub;
    if (!slave || !Array.isArray(slave.Appearance)) return;

    for (const item of slave.Appearance.slice()) {
      const group = item?.Asset?.Group;
      if (group?.Category === "Item" &&
          !(group.Name === "ItemNeck" && item.Asset.Name === "SlaveCollar")) {
        if (typeof window.InventoryRemove === "function") {
          window.InventoryRemove(slave, group.Name);
        }
      }
    }

    if (typeof window.CharacterNaked === "function") {
      window.CharacterNaked(slave);
    } else if (typeof window.CharacterAppearanceNaked === "function") {
      window.CharacterAppearanceNaked(slave);
      if (typeof window.CharacterRefresh === "function") {
        window.CharacterRefresh(slave, false);
      }
    }

    // Keep the current dialogue/result intact; the next dialogue rebuild omits Release her.
    slave.__bcShitManagementSlaveReleased = true;
    slave.AllowItem = true;
    slave.Dialog = slave.Dialog.filter(entry =>
      !(String(entry?.Stage) === "0" && entry?.Option === "(Release her.)"));
    slave.MustDraw = true;
  };

  const slavePlayStage = "BCShitManagementSlavePlay";
  const slavePlayOptions = [
    {
      Option: "(Tickle her.)",
      Result: "(You tickle her ribs and tummy. She laughs and squirms a little.)"
    },
    {
      Option: "(Kiss her.)",
      Result: "(You share a slow kiss. She giggles.)"
    },
    {
      Option: "(Fondle her breast.)",
      Result: "(You fondle her breast. She moans softly and blushes.)"
    },
    {
      Option: "(Slap her.)",
      Result: "(You slap her face. She bows her head.)"
    },
    {
      Option: "(Spank her.)",
      Result: "(You spank her. She sharply inhales.)"
    },
    {
      Option: "(Masturbate her.)",
      Result: "(You touch her intimately as she focuses on resisting the pleasure.)"
    }
  ];

  const syncManagementSlaveOptions = character => {
    if (!character || character !== window.ManagementSub ||
        !Array.isArray(character.Dialog)) return;

    // Remove only our injected menu entries so rebuilding the dialog is safe.
    character.Dialog = character.Dialog.filter(entry =>
      !entry?.__bcShitManagementSlavePlayEntry);

    if (!mistressIsRestrained()) return;

    const playEntries = character.Dialog.filter(entry =>
      String(entry?.Stage) === "0" && entry?.Option === "(Play with her.)");
    if (playEntries.length) {
      const playEntry = playEntries[0];
      character.Dialog = character.Dialog.filter(entry =>
        !(String(entry?.Stage) === "0" && entry?.Option === "(Play with her.)"));
      character.Dialog.push({
        ...playEntry,
        Stage: "0",
        Result: "(You start to play with " +
          (typeof window.CharacterPronoun === "function"
            ? window.CharacterPronoun(character, "Object", false)
            : "her") + ".)",
        NextStage: slavePlayStage,
        Function: "",
        Prerequisite: "DialogBCShitManagementMistressRestrained()"
      });
    }

    if (character.__bcShitManagementSlaveReleased) {
      character.Dialog = character.Dialog.filter(entry =>
        !(String(entry?.Stage) === "0" && entry?.Option === "(Release her.)"));
    } else {
      for (const entry of character.Dialog) {
        if (String(entry?.Stage) === "0" && entry?.Option === "(Release her.)") {
          entry.NextStage = "0";
          const releasePronoun = typeof window.CharacterPronoun === "function" ? window.CharacterPronoun(character, "Subject", false) : "she";
          entry.Result = "(" + releasePronoun.charAt(0).toUpperCase() + releasePronoun.slice(1) + " stretches her wrists.) Thank you miss. You can also tie me up too.";
          entry.Function = "DialogBCShitManagementReleaseSlave()";
          entry.Prerequisite = "DialogBCShitManagementMistressRestrained()";
        }
      }
    }

    for (const option of slavePlayOptions) {
      character.Dialog.push({
        Stage: slavePlayStage,
        Option: option.Option,
        Result: option.Result,
        NextStage: slavePlayStage,
        Function: "",
        Prerequisite: "",
        __bcShitManagementSlavePlayEntry: true
      });
    }

    character.Dialog.push({
      Stage: slavePlayStage,
      Option: "(Stop playing.)",
      Result: "(You take a step back.)",
      NextStage: "0",
      Function: "",
      Prerequisite: "",
      __bcShitManagementSlavePlayEntry: true
    });

    character.Dialog.push({
      Stage: slavePlayStage,
      Option: "(Leave her.)",
      Result: "",
      NextStage: "",
      Function: "DialogLeave()",
      Prerequisite: "",
      __bcShitManagementSlavePlayEntry: true
    });
  };

  if (typeof window.CharacterSetCurrent === "function") {
    const originalSetCurrent = window.CharacterSetCurrent;
    window.CharacterSetCurrent = function (character, ...args) {
      syncManagementSlaveOptions(character);
      return originalSetCurrent.call(this, character, ...args);
    };
  }

  if (typeof window.CharacterBuildDialog === "function") {
    const originalBuildDialog = window.CharacterBuildDialog;
    window.CharacterBuildDialog = function (character, ...args) {
      syncManagementSlaveOptions(character);
      return originalBuildDialog.call(this, character, ...args);
    };
  }

  window.__bcShitManagementSlaveOptionsInstalled = true;
})();
