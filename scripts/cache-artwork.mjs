const ROOT = "modules/the-system/assets/caches/";
const CONTAINMENT_ROOT = ROOT + "containment/";
const DEFAULTS = new Set(["", "icons/svg/item-bag.svg", "icons/svg/mystery-man.svg"]);

const ARTWORK = Object.freeze({
 custom: "curated",
 error: "error",
 equipment: "equipment",
 weapon: "equipment",
 armor: "equipment",
 accessory: "equipment",
 tool: "equipment",
 kit: "equipment",
 consumable: "supply",
 potion: "supply",
 food: "supply",
 book: "book",
 recipe: "recipe",
 scroll: "recipe",
 material: "material",
 rune: "ascension",
 ascension: "ascension"
});

const CHEST_ARTWORK = new Set(["sealed", ...Object.values(ARTWORK)].map(name => ROOT + name + ".webp"));

export function cacheArtwork(kind) {
 const name = Object.hasOwn(ARTWORK, kind) ? ARTWORK[kind] : "sealed";
 return CONTAINMENT_ROOT + name + ".webp";
}

export function hasDefaultCacheArtwork(img) {
 return DEFAULTS.has(img ?? "") || CHEST_ARTWORK.has(img);
}

export function cacheArtworkOverride(item) {
 const spec = item?.flags?.["the-system"]?.systemCache;
 if (!spec?.kind || !hasDefaultCacheArtwork(item.img)) return null;
 return cacheArtwork(spec.kind);
}
