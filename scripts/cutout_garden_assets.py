#!/usr/bin/env python3
"""
Détourage propre des stickers du Potager Collectif & Maison Zinzine :
- Flood-fill contigu depuis les 4 bords (alpha = 0) pour préserver les reflets blancs internes
  (yeux, lunettes, hublot, bulles, éclats).
- Anti-aliasing doux sur la frange de 1 px (zéro liseré blanc sur l'herbe ou le ciel).
- Pour les structures ajourées (tour en bois, brouette, branches), option de débouchage
  des grands trous de fond blanc pur encadrés par des barreaux.
- Recadrage automatique des marges vides (padding 4 px) et redimensionnement optimisé.
- Alignement au pixel près des calques de décor 3:2 sur maison_base.
"""

import os
import sys
from collections import deque
from PIL import Image

RAW_DIR = (
    sys.argv[1]
    if len(sys.argv) > 1
    else "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/db8e0cc9-1df9-4783-97d6-a9bc8f56b89a/scratch/garden_raw"
)
OUT_DIR = (
    sys.argv[2]
    if len(sys.argv) > 2
    else "/home/antigravity/appli-familiale/public/assets/garden"
)

os.makedirs(OUT_DIR, exist_ok=True)


def is_bg_white(r, g, b, tol_lum=232, tol_chroma=22):
    return r >= tol_lum and g >= tol_lum and b >= tol_lum and (max(r, g, b) - min(r, g, b)) <= tol_chroma


def flood_fill_cutout(
    in_path,
    out_path,
    max_side=520,
    clear_inner_holes=False,
    hole_min_area=90,
    hole_lum=244,
    hole_chroma=14,
):
    im = Image.open(in_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    visited = bytearray(w * h)
    cleared = bytearray(w * h)
    q = deque()

    # Seed from all 4 outer edges
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx]:
                r, g, b, a = px[x, y]
                if a == 0 or is_bg_white(r, g, b):
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx]:
                r, g, b, a = px[x, y]
                if a == 0 or is_bg_white(r, g, b):
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        x, y = q.popleft()
        idx = y * w + x
        cleared[idx] = 1
        px[x, y] = (255, 255, 255, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx]:
                    r, g, b, a = px[nx, ny]
                    if a == 0 or is_bg_white(r, g, b):
                        visited[nidx] = 1
                        q.append((nx, ny))

    # Optional: clear pure-white interior sky gaps inside open wooden lattices / branches
    if clear_inner_holes:
        seen_inner = bytearray(w * h)
        for y in range(1, h - 1):
            for x in range(1, w - 1):
                idx = y * w + x
                if cleared[idx] or seen_inner[idx]:
                    continue
                r, g, b, a = px[x, y]
                if a > 0 and is_bg_white(r, g, b, tol_lum=hole_lum, tol_chroma=hole_chroma):
                    comp = []
                    cq = deque([(x, y)])
                    seen_inner[idx] = 1
                    while cq:
                        cx, cy = cq.popleft()
                        comp.append((cx, cy))
                        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                            if 0 <= nx < w and 0 <= ny < h:
                                nidx = ny * w + nx
                                if not cleared[nidx] and not seen_inner[nidx]:
                                    nr, ng, nb, na = px[nx, ny]
                                    if na > 0 and is_bg_white(nr, ng, nb, tol_lum=hole_lum - 8, tol_chroma=hole_chroma + 6):
                                        seen_inner[nidx] = 1
                                        cq.append((nx, ny))
                    if len(comp) >= hole_min_area:
                        for cx, cy in comp:
                            cleared[cy * w + cx] = 1
                            px[cx, cy] = (255, 255, 255, 0)

    # Soft 1-pixel anti-aliasing halo reduction along newly transparent borders
    fringe = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            idx = y * w + x
            if cleared[idx]:
                continue
            if (
                cleared[idx - 1]
                or cleared[idx + 1]
                or cleared[idx - w]
                or cleared[idx + w]
            ):
                r, g, b, a = px[x, y]
                lum = (r + g + b) / 3.0
                chroma = max(r, g, b) - min(r, g, b)
                if lum > 205 and chroma < 35:
                    new_a = int(max(0, min(255, (245 - lum) / 40.0 * 255)))
                    fringe.append((x, y, r, g, b, new_a))
    for x, y, r, g, b, na in fringe:
        px[x, y] = (r, g, b, na)

    # Auto-crop empty transparent margins (+ 4 px breathing room)
    bbox = im.getbbox()
    if bbox:
        x0, y0, x1, y1 = bbox
        pad = 4
        im = im.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))

    # Resize cleanly for mobile/tablet crispness without bloating APK
    cw, ch = im.size
    if max(cw, ch) > max_side:
        scale = max_side / float(max(cw, ch))
        im = im.resize((max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))), Image.LANCZOS)

    im.save(out_path, "WEBP", quality=84, method=5)
    return im.size, os.path.getsize(out_path)


def align_backdrop(base_img, layer_path, out_path):
    """Aligne un calque 3:2 sur maison_base (gère la petite différence de hauteur éventuelle)."""
    bw, bh = base_img.size
    layer = Image.open(layer_path).convert("RGB")
    lw, lh = layer.size

    if (lw, lh) == (bw, bh):
        aligned = layer
    else:
        # Compare resize vs top-crop vs bottom-crop on the house region (x: 180..540, y: 120..360)
        def house_mse(cand):
            b_crop = base_img.crop((180, 120, 540, 360))
            c_crop = cand.crop((180, 120, 540, 360))
            bp = list(b_crop.get_flattened_data())
            cp = list(c_crop.get_flattened_data())
            diff = sum((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 for a, b in zip(bp, cp))
            return diff / float(len(bp))

        candidates = []
        candidates.append(("resize", layer.resize((bw, bh), Image.LANCZOS)))
        if lw == bw and lh > bh:
            dy = lh - bh
            candidates.append(("crop_bottom", layer.crop((0, 0, bw, bh))))
            candidates.append(("crop_top", layer.crop((0, dy, bw, lh))))
            candidates.append(("crop_center", layer.crop((0, dy // 2, bw, dy // 2 + bh))))
        best_name, aligned = min(candidates, key=lambda item: house_mse(item[1]))
        print(f"  [align] {os.path.basename(layer_path)} ({lw}x{lh} -> {bw}x{bh}) via {best_name}")

    aligned.save(out_path, "WEBP", quality=84, method=5)
    return aligned.size, os.path.getsize(out_path)


def main():
    # 1. Backdrops (3:2 aligned, WebP léger)
    base_raw = os.path.join(RAW_DIR, "maison_base.jpeg")
    base_img = Image.open(base_raw).convert("RGB")
    base_out = os.path.join(OUT_DIR, "maison_base.webp")
    base_img.save(base_out, "WEBP", quality=84, method=5)
    print(f"OK maison_base.webp {base_img.size} ({os.path.getsize(base_out)//1024} KB)")

    for src, dst in [
        ("noue_eau.jpeg", "noue_eau.webp"),
        ("noue_pont.png", "noue_pont.webp"),
        ("maison_bonbon.png", "maison_bonbon.webp"),
    ]:
        sz, fsz = align_backdrop(base_img, os.path.join(RAW_DIR, src), os.path.join(OUT_DIR, dst))
        print(f"OK {dst:24s} {sz} ({fsz//1024} KB)")

    # 2. Stickers (4-corner flood-fill + auto-crop, WebP alpha léger)
    stickers = [
        ("tour_controle_3.png", "tour_controle.webp", 480, True, 80),
        ("toboggan_tube_3.png", "toboggan_tube.webp", 420, False, 100),
        ("brouette_bottes.jpeg", "brouette_bottes.webp", 380, True, 80),
        ("carotte_fusee.png", "carotte_fusee.webp", 380, False, 100),
        ("champignon_trompette.png", "champignon_trompette.webp", 380, False, 100),
        ("brocoli_parapluie.png", "brocoli_parapluie.webp", 380, True, 180),
        ("fougere_ressort.png", "fougere_ressort.webp", 380, True, 140),
        ("arbre_spaghettis.png", "arbre_spaghettis.webp", 420, True, 120),
        ("citrouille_disco.png", "citrouille_disco.webp", 380, False, 100),
        ("canard_bulles.png", "canard_bulles.webp", 340, False, 100),
        ("grenouille_nenuphar.png", "grenouille_nenuphar.webp", 360, False, 100),
    ]

    for src, dst, max_side, clear_holes, min_area in stickers:
        sz, fsz = flood_fill_cutout(
            os.path.join(RAW_DIR, src),
            os.path.join(OUT_DIR, dst),
            max_side=max_side,
            clear_inner_holes=clear_holes,
            hole_min_area=min_area,
        )
        print(f"OK {dst:26s} {sz} ({fsz//1024} KB)")


if __name__ == "__main__":
    main()
