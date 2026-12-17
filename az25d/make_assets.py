# -*- coding: utf-8 -*-
"""아마존 2.5D 그림 붙이기 — 그림 담당이 새 그림을 넣으면 이것만 다시 돌리면 된다.
읽는 곳: C:\\kiwoom_work\\tour_icons\\buggy\\side\\game\\{bg,animal,equip,contact,fail}\\*.png
         C:\\kiwoom_work\\tour_icons\\buggy\\side\\front_gap\\ (뿌리 틈 앞모습 5장)
쓰는 곳: az25d\\img\\g\\*.webp  +  az25d\\img\\g\\manifest.js (있는 그림 목록, 게임이 읽음)
파일 이름 규칙(접두어):
  bg_<이름>     배경 판(b01_gate…b13_cusco, far_andes) — 양옆 25% 서서히 투명(판 사이 부드럽게)
  an_<이름>     동물(<이름>_cut.png 있으면 그것, 투명 부분 잘라 냄)
  eq_<이름>     장비 장착 버기 옆모습(_cut 판이 원본보다 새것이면 그것, 아니면 자홍 바탕 지움) 예 eq_arm_2_work_a
  ct_<이름>     닿는 장면 전체 그림(예 ct_arm_rock, ct_arm_tree)
  fl_<이름>     실패 장면 전체 그림(예 fl_heli_canopy)
  gap_*         뿌리 틈 앞모습
게임 안 어떤 그림을 어디에 쓰는지는 index.html 의 「자산 표」(ASSET) 한 곳에 있다.
다시 돌린 뒤 index.html 의 ?v= 숫자를 올린다. -f = 전부 다시 만들기.
"""
import os, sys, glob, json
from PIL import Image, ImageChops

SRC = r"C:\kiwoom_work\tour_icons\buggy\side\game"
GAP = r"C:\kiwoom_work\tour_icons\buggy\side\front_gap"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "img", "g")
os.makedirs(OUT, exist_ok=True)
FORCE = "-f" in sys.argv
made, keys = [], {}


def fresh(src, dst):
    return FORCE or not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src)


def save(im, key, q=82):
    im.save(os.path.join(OUT, key + ".webp"), "WEBP", quality=q, method=5)
    made.append(key)


def fit_w(im, w):
    if im.width <= w:
        return im
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)


def magenta_key(im):
    im = im.convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            m = min(r, b) - g  # 자홍 정도
            if m > 90 and r > 150 and b > 150:
                px[x, y] = (0, 0, 0, 0)
            elif m > 40:
                k = (m - 40) / 50.0
                px[x, y] = (min(r, g + 40), g, min(b, g + 40), int(255 * (1 - k)))  # 자홍 번짐 빼기
    return im


def edge_fade(im, frac=0.25):
    im = im.convert("RGBA")
    w, h = im.size
    f = int(w * frac)
    mask = Image.new("L", (w, 1), 255)
    for x in range(f):
        v = int(255 * (x / f) ** 1.5)
        mask.putpixel((x, 0), v)
        mask.putpixel((w - 1 - x, 0), v)
    im.putalpha(ImageChops.multiply(im.getchannel("A"), mask.resize((w, h))))
    return im


def crop_alpha(im):
    im = im.convert("RGBA")
    bb = im.getchannel("A").point(lambda v: 255 if v > 20 else 0).getbbox()
    return im.crop(bb) if bb else im


def do(dirn, pre, fn):
    for p in sorted(glob.glob(os.path.join(SRC, dirn, "*.png"))):
        n = os.path.splitext(os.path.basename(p))[0]
        if "preview" in n or "check" in n:
            continue
        if dirn in ("equip", "animal"):
            if n.endswith("_cut"):
                continue
            cut = os.path.join(SRC, dirn, n + "_cut.png")
            if os.path.exists(cut) and os.path.getsize(cut) > 0 and (dirn == "animal" or os.path.getmtime(cut) >= os.path.getmtime(p)):
                p = cut
        key = pre + n
        dst = os.path.join(OUT, key + ".webp")
        if fresh(p, dst):
            save(fn(Image.open(p), n), key)
        im = Image.open(dst)
        keys[key] = [im.width, im.height]


do("bg", "bg_", lambda im, n: fit_w(im, 1792).convert("RGB") if n.startswith("far_") else edge_fade(fit_w(im, 1792)))
do("animal", "an_", lambda im, n: fit_w(crop_alpha(im) if im.mode == "RGBA" else im, 900))
do("equip", "eq_", lambda im, n: fit_w(im, 1376).convert("RGBA") if im.mode == "RGBA" else magenta_key(fit_w(im, 1376)))
do("contact", "ct_", lambda im, n: fit_w(im, 1376).convert("RGB"))
do("fail", "fl_", lambda im, n: fit_w(im, 1376).convert("RGB"))

GAPF = {"gap_bg": ("bg_gap.png", 1600, False), "gap_stuck": ("buggy_front_stuck.png", 1600, False),
        "gap_wide": ("buggy_front_wide_cut.png", 800, True), "gap_mid": ("buggy_front_mid_cut.png", 800, True),
        "gap_narrow": ("buggy_front_narrow_cut.png", 800, True)}
for key, (fn, w, cut) in GAPF.items():
    p = os.path.join(GAP, fn)
    if not os.path.exists(p):
        continue
    dst = os.path.join(OUT, key + ".webp")
    if fresh(p, dst):
        im = Image.open(p)
        if cut:  # 앞모습 3장은 같은 높이로(폭만 줄어 보이게)
            im = crop_alpha(im)
            im = im.resize((round(im.width * 640 / im.height), 640), Image.LANCZOS)
        else:
            im = fit_w(im.convert("RGB"), w)
        save(im, key)
    im = Image.open(dst)
    keys[key] = [im.width, im.height]

with open(os.path.join(OUT, "manifest.js"), "w", encoding="utf-8") as f:
    f.write("/* make_assets.py 가 만듦 — 손으로 고치지 말 것 */\nwindow.AZM=" + json.dumps(keys, ensure_ascii=False) + ";\n")
print("new", len(made), ":", " ".join(made))
print("total", len(keys), "->", OUT)
