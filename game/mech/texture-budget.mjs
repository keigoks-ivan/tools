// 貼圖太大時在載入後縮小：省顯示卡與主記憶體（2048 的一張含縮圖階約 21 MB）。只縮近看也分不出來的
export function shrink(texture, max) {
  const i = texture?.image, w = i?.width ?? 0, h = i?.height ?? 0, k = max / Math.max(w, h);
  if (!(k < 1) || typeof document === 'undefined' || texture.isCompressedTexture || texture.isDataTexture) return texture;
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return texture;
  x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
  c.settled = true; texture.image = c; texture.needsUpdate = true; i.close?.(); return texture;
}
// 模型的法線、粗糙、遮蔽圖縮到 max，顏色圖保留原尺寸
export function shrinkDetail(root, max, keys = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
  const seen = new Set();
  root.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of keys) if (m[k] && !seen.has(m[k].source)) { shrink(m[k], max); seen.add(m[k].source); } });
  return root;
}
// 內建顯示卡和主記憶體共用空間：第一次畫之前，把場景裡載入的圖全部縮到 max。程式畫的畫布不動（可能還會重畫）
export function shrinkScene(max, ...scenes) {
  const seen = new Set();
  for (const s of scenes) s.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) {
    const t = m[k]; if (!t?.isTexture || seen.has(t.source)) continue; seen.add(t.source);
    const i = t.image; if ((typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && i instanceof HTMLImageElement)) shrink(t, max);
  } });
}
