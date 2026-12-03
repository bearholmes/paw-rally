#!/usr/bin/env python3
"""PAW RALLY 고디테일 산악 특급 열차(기관차 + 객차) Sprite-Stacking 슬라이스 생성 스크립트.

`.agents/skills/sprite-stacking/scripts/articulate.py`의 `VoxelVolume`을 사용하여
개모차 캐릭터와 동일한 카메라 부감률(SQUASH=0.66, SPACING=1.15) 및 1px 외곽선 톤에 맞는
입체 기관차(`train_loco.png`)와 객차(`train_coach.png`) 슬라이스 스트립을 생성한다.
"""
from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SKILL_SCRIPTS = ROOT / ".agents" / "skills" / "sprite-stacking" / "scripts"
sys.path.insert(0, str(SKILL_SCRIPTS))

from articulate import MAT_CHROME, MAT_GLASS, MAT_MATTE, MAT_SATIN, VoxelVolume  # noqa: E402

LOCO_W = 112
COACH_W = 104
TRAIN_L = 36  # y: 0(북쪽 뒷면) .. 35(남쪽 카메라 방향 정면 옆벽)
TRAIN_H = 38  # z: 0(레일 접지면) .. 37(팬터그래프 상단)


def sculpt_undercarriage_and_wheels(vol: VoxelVolume, w: int, wheel_groups: list[float]):
    """하부 강철 대차(Bogie) 프레임, 브레이크 실린더, 플랜지 차륜 및 화이트월/연결봉 조형."""
    chassis_dark = (40, 43, 50)
    bogie_mid = (64, 70, 80)
    wheel_rim = (168, 178, 190)
    wheel_hub = (96, 104, 116)
    rod_steel = (208, 216, 224)

    # 하부 언더프레임 베이스 (z=5..8)
    vol.rrect_prism(3, w - 4, 5, TRAIN_L - 6, 5, 8, r=3.0, col=chassis_dark, material=MAT_SATIN)
    # 중앙 하부 기기함 (배터리·공기탱크 박스, z=3..6)
    vol.rrect_prism(w * 0.34, w * 0.64, 6, TRAIN_L - 6, 3, 6, r=2.0, col=bogie_mid, material=MAT_SATIN)
    vol.engrave(w * 0.36, w * 0.62, TRAIN_L - 7, TRAIN_L - 5, 4, 6, chassis_dark, axis="x", step=4, width=1)

    # 전·후방 보기(Bogie) 대차와 차륜 쌍
    for gx in wheel_groups:
        # 대차 사이드 프레임
        vol.box(gx - 13, gx + 13, 4, 7, 3, 7, bogie_mid, material=MAT_SATIN)
        vol.box(gx - 13, gx + 13, TRAIN_L - 8, TRAIN_L - 5, 3, 7, bogie_mid, material=MAT_SATIN)

        for wx in [gx - 7.5, gx + 7.5]:
            # 남쪽·북쪽 강철 차륜 (반경 4.2, 중심 z=4.2)
            for y0, y1 in [(3, 6), (TRAIN_L - 7, TRAIN_L - 4)]:
                vol.cyl_y(wx, 4.2, 4.2, y0, y1, chassis_dark, material=MAT_SATIN)
                vol.cyl_y(wx, 4.2, 2.8, y0, y1, wheel_rim, material=MAT_CHROME)
                vol.cyl_y(wx, 4.2, 1.3, y0, y1, wheel_hub, material=MAT_SATIN)

        # 남쪽 차륜 사이 은빛 사이드 연결 로드 포인트
        vol.box(gx - 8, gx + 8, TRAIN_L - 4, TRAIN_L - 3, 3.6, 4.8, rod_steel, material=MAT_CHROME)


def sculpt_coach(vol: VoxelVolume):
    """알파인 특급 객차: 크림슨 레드 하부 + 골드 핀스트라이프 + 웜 아이보리 창문대 + 파노라마 창문 + 아치형 루프."""
    w = COACH_W
    red_dark = (156, 44, 42)
    red_main = (198, 62, 56)
    gold_trim = (238, 194, 92)
    cream_wall = (246, 234, 206)
    roof_light = (236, 238, 236)
    roof_mid = (196, 204, 206)
    hvac_col = (124, 136, 142)
    door_frame = (138, 42, 40)
    glass_dark = (44, 76, 86)
    glass_mid = (64, 108, 118)
    glass_glint = (172, 224, 230)
    bellows = (48, 52, 58)

    sculpt_undercarriage_and_wheels(vol, w, [22.0, w - 23.0])

    # 양 끝단 차량 연결 주름막(Gangway bellows) 돌출부
    vol.rrect_prism(0, 4, 8, TRAIN_L - 9, 8, 27, r=2.0, col=bellows)
    vol.rrect_prism(w - 5, w - 1, 8, TRAIN_L - 9, 8, 27, r=2.0, col=bellows)

    # 1. 하부 크림슨 레드 바디 스커트 & 벨트 (z=8..15)
    vol.rrect_prism(3, w - 4, 4, TRAIN_L - 5, 8, 10, r=3.5, col=red_dark, taper_bottom=1.0)
    vol.rrect_prism(3, w - 4, 4, TRAIN_L - 5, 10, 14, r=3.5, col=red_main)
    # 골드 핀스트라이프 (z=15)
    vol.rrect_prism(3, w - 4, 4, TRAIN_L - 5, 15, 15, r=3.5, col=gold_trim, material=MAT_CHROME)

    # 2. 상부 크림 아이보리 창문 벨트 (z=16..26)
    vol.rrect_prism(3, w - 4, 4, TRAIN_L - 5, 16, 26, r=3.5, col=cream_wall)
    # 상단 레드 처마 밴드 (z=27)
    vol.rrect_prism(3, w - 4, 4, TRAIN_L - 5, 27, 27, r=3.5, col=red_main)

    # 양 끝 승강 출입문 (남쪽·북쪽 벽면, x=8..15 및 w-16..w-9)
    for dx0, dx1 in [(8, 15), (w - 16, w - 9)]:
        for y_wall in [4, TRAIN_L - 6]:
            vol.box(dx0, dx1, y_wall, y_wall + 1, 9, 25, door_frame)
            vol.box(dx0 + 1, dx1 - 1, y_wall, y_wall + 1, 10, 24, red_main)
            # 출입문 상단 작은 창문
            vol.box(dx0 + 2, dx1 - 2, y_wall, y_wall + 1, 17, 23, glass_dark, material=MAT_GLASS)
            vol.set(dx0 + 2, y_wall + (1 if y_wall > 10 else 0), 22, glass_glint, material=MAT_GLASS)

    # 파노라마 승객석 대형 창문 4개 (x=20..83 구간)
    win_starts = [20, 36, 52, 68]
    for wx0 in win_starts:
        wx1 = wx0 + 12
        for y_wall, glint_y in [(4, 4), (TRAIN_L - 6, TRAIN_L - 5)]:
            # 창문 안쪽 1px 오목하게 파서 입체 창틀 단차 형성!
            vol.box(wx0, wx1, glint_y, glint_y, 17, 25, (0, 0, 0), fill=False)
            inner_y = glint_y + 1 if glint_y == 4 else glint_y - 1
            vol.box(wx0, wx1, inner_y, inner_y, 17, 25, glass_dark, material=MAT_GLASS)
            vol.box(wx0 + 1, wx1 - 1, inner_y, inner_y, 18, 24, glass_mid, material=MAT_GLASS)
            # 대각선 유리 반사 하이라이트
            for d in range(4):
                vol.set(wx0 + 2 + d, inner_y, 24 - d, glass_glint, material=MAT_GLASS)
                vol.set(wx0 + 3 + d, inner_y, 24 - d, glass_glint, material=MAT_GLASS)

    # 3. 둥근 아치형 알파인 지붕 (z=28..32)
    for dz in range(5):
        z = 28 + dz
        inset_y = 1.0 + dz * 1.35
        inset_x = dz * 0.6
        col = roof_mid if dz == 0 else roof_light
        vol.rrect_prism(3 + inset_x, w - 4 - inset_x, 4 + inset_y, TRAIN_L - 5 - inset_y, z, z, r=3.5, col=col)

    # 지붕 위 공조기(HVAC) 유닛 2개 & 리지 런웨이
    vol.rrect_prism(16, w - 17, 15, TRAIN_L - 16, 33, 33, r=1.5, col=roof_mid)
    for hx0, hx1 in [(26, 44), (w - 45, w - 27)]:
        vol.rrect_prism(hx0, hx1, 12, TRAIN_L - 13, 33, 35, r=2.0, col=hvac_col, material=MAT_SATIN)
        vol.engrave(hx0 + 3, hx1 - 3, 13, TRAIN_L - 14, 35, 35, chassis_col := (64, 72, 78), axis="x", step=3, width=1)
        _ = chassis_col


def sculpt_locomotive(vol: VoxelVolume):
    """선두 기관차: 유선형 경사 전두부 + 검은 배장기(Cowcatcher) + 파노라마 운전석 유리 + 골드 V-엠블럼 + 팬터그래프."""
    w = LOCO_W
    red_dark = (156, 44, 42)
    red_main = (202, 64, 58)
    gold_trim = (242, 198, 92)
    cream_wall = (246, 234, 206)
    roof_light = (236, 238, 236)
    roof_mid = (194, 202, 206)
    hvac_col = (120, 132, 140)
    plow_dark = (36, 40, 48)
    plow_stripe = (238, 186, 68)
    glass_dark = (40, 70, 82)
    glass_mid = (62, 108, 120)
    glass_glint = (182, 232, 238)
    lamp_glow = (255, 246, 186)

    sculpt_undercarriage_and_wheels(vol, w - 6, [23.0, w - 30.0])

    # 후미 연결 주름막
    vol.rrect_prism(0, 4, 8, TRAIN_L - 9, 8, 27, r=2.0, col=(48, 52, 58))

    # 전두부 하단 쐐기형 배장기(Snowplow / Cowcatcher, x=w-18..w-2, z=2..8)
    for z in range(2, 9):
        dz = z - 2
        front_x = w - 2 - (6 - dz) * 0.45
        for x in range(w - 18, int(round(front_x)) + 1):
            t = max(0.0, (x - (w - 18)) / max(1.0, front_x - (w - 18)))
            half_span = (TRAIN_L * 0.5 - 4.5) * (1.0 - t * 0.48)
            yc = (TRAIN_L - 1) * 0.5
            y0 = int(round(yc - half_span))
            y1 = int(round(yc + half_span))
            col = plow_stripe if (x + z) % 5 == 0 and x > w - 9 else plow_dark
            vol.box(x, x, y0, y1, z, z, col, material=MAT_SATIN)

    # 유선형 기관차 본체 (z=8..27): 앞코(x > w-24)가 매끄럽게 뒤로 경사지며 좁아짐!
    for z in range(8, 28):
        # z=8..14는 완만, z=16..27 운전석 창문 구간은 날렵하게 뒤로 후퇴(Aerodynamic rake!)
        rake = 0.0 if z <= 13 else (z - 13) * 0.72
        front_x = (w - 3) - rake
        inset_y = 0.0 if z <= 14 else (z - 14) * 0.08
        if z <= 10:
            col = red_dark
        elif z <= 14 or z == 27:
            col = red_main
        elif z == 15:
            col = gold_trim
        else:
            col = cream_wall
        vol.rrect_prism(3, front_x, 4 + inset_y, TRAIN_L - 5 - inset_y, z, z, r=5.2, col=col)

    # 전두부 골드 V-윙 엠블럼 & 트윈 헤드라이트 + 상단 서치라이트!
    vol.rrect_prism(w - 9, w - 3, 9, TRAIN_L - 10, 12, 14, r=3.0, col=gold_trim, material=MAT_CHROME)
    for ly in [10, TRAIN_L - 11]:
        vol.box(w - 5, w - 2, ly - 1.5, ly + 1.5, 10, 13, lamp_glow, emissive=True, material=MAT_GLASS)
    # 지붕 이마 서치라이트
    vol.box(w - 16, w - 12, 16, 19, 27, 29, lamp_glow, emissive=True, material=MAT_GLASS)

    # 운전석 랩어라운드 파노라마 전면·측면 유리창 (z=18..25)
    for z in range(18, 26):
        rake = (z - 13) * 0.72
        fx = int(round((w - 3) - rake))
        # 전면 유리창
        vol.box(fx - 3, fx, 8, TRAIN_L - 9, z, z, glass_dark, material=MAT_GLASS)
        vol.box(fx - 2, fx, 10, TRAIN_L - 11, z, z, glass_mid, material=MAT_GLASS)
        if z in (22, 23):
            vol.box(fx - 1, fx, 11, 15, z, z, glass_glint, material=MAT_GLASS)
        # 운전석 남·북 측면 창문
        vol.box(w - 27, fx - 5, 4, 5, z, z, glass_dark, material=MAT_GLASS)
        vol.box(w - 27, fx - 5, TRAIN_L - 6, TRAIN_L - 5, z, z, glass_dark, material=MAT_GLASS)
        if 19 <= z <= 24:
            vol.box(w - 25, fx - 7, TRAIN_L - 6, TRAIN_L - 5, z, z, glass_mid, material=MAT_GLASS)
    vol.set(w - 22, TRAIN_L - 5, 24, glass_glint, material=MAT_GLASS)
    vol.set(w - 21, TRAIN_L - 5, 23, glass_glint, material=MAT_GLASS)

    # 기관실 측면 승무원 도어 & 냉각 루버 그릴 + 객실 창문 2개
    for y_wall in [4, TRAIN_L - 6]:
        # 승무원 도어 (x=w-36..w-30)
        vol.box(w - 36, w - 30, y_wall, y_wall + 1, 10, 25, red_dark)
        vol.box(w - 35, w - 31, y_wall, y_wall + 1, 18, 23, glass_dark, material=MAT_GLASS)

    # 기관실 방열 루버 그릴 (x=10..34)
    vol.box(10, 34, TRAIN_L - 6, TRAIN_L - 5, 17, 24, (196, 186, 164))
    vol.engrave(11, 33, TRAIN_L - 6, TRAIN_L - 5, 18, 23, (112, 104, 92), axis="x", step=3, width=1)
    vol.box(10, 34, 4, 5, 17, 24, (196, 186, 164))
    vol.engrave(11, 33, 4, 5, 18, 23, (112, 104, 92), axis="x", step=3, width=1)

    # 기관차 후방 승객/수하물 창문 2개 (x=40..52, 58..70)
    for wx0 in [40, 58]:
        wx1 = wx0 + 12
        for glint_y in [4, TRAIN_L - 5]:
            vol.box(wx0, wx1, glint_y, glint_y, 17, 25, (0, 0, 0), fill=False)
            inner_y = glint_y + 1 if glint_y == 4 else glint_y - 1
            vol.box(wx0, wx1, inner_y, inner_y, 17, 25, glass_dark, material=MAT_GLASS)
            vol.box(wx0 + 1, wx1 - 1, inner_y, inner_y, 18, 24, glass_mid, material=MAT_GLASS)
            for d in range(3):
                vol.set(wx0 + 2 + d, inner_y, 24 - d, glass_glint, material=MAT_GLASS)

    # 아치형 지붕 (z=28..32)
    for dz in range(5):
        z = 28 + dz
        inset_y = 1.0 + dz * 1.35
        front_x = (w - 14) - dz * 1.4
        col = roof_mid if dz == 0 else roof_light
        vol.rrect_prism(3 + dz * 0.5, front_x, 4 + inset_y, TRAIN_L - 5 - inset_y, z, z, r=4.0, col=col)

    # 지붕 위 공조기 + 다이아몬드형 팬터그래프(집전장치, x=18..36, z=33..37)!
    vol.rrect_prism(46, 68, 12, TRAIN_L - 13, 33, 35, r=2.0, col=hvac_col, material=MAT_SATIN)
    # 팬터그래프 절연 애자 베이스
    panto_steel = (76, 84, 96)
    panto_top = (212, 168, 76)
    vol.box(18, 34, 13, TRAIN_L - 14, 33, 33, hvac_col)
    for py in [14.5, TRAIN_L - 15.5]:
        vol.tube((20, py, 33), (26, py, 36.5), 0.7, panto_steel, material=MAT_CHROME)
        vol.tube((32, py, 33), (26, py, 36.5), 0.7, panto_steel, material=MAT_CHROME)
    vol.box(24, 28, 11, TRAIN_L - 12, 36.5, 37, panto_top, material=MAT_CHROME)


def save_strip(vol: VoxelVolume, out_path: Path) -> np.ndarray:
    rgba = vol.to_rgba_volume()
    strip = np.concatenate(list(rgba), axis=1)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(strip).save(out_path, optimize=True)
    return strip


def render_train_stack(strip: np.ndarray, w: int, l: int, h: int, squash: float = 0.66, spacing: float = 1.15) -> Image.Image:
    """개모차와 동일한 부감(squash=0.66, spacing=1.15) + 단일 1px 외곽선으로 구워 검수."""
    bw = w + 8
    bh = int(math.ceil(l * squash + h * spacing)) + 12
    ox = 4
    cy_base = bh - int(math.ceil(l * squash)) - 4

    buf = np.zeros((bh, bw, 4), dtype=np.uint8)
    sl_h_scaled = max(1, int(round(l * squash)))

    for z in range(h):
        sl = strip[:, z * w : (z + 1) * w]
        if not (sl[..., 3] > 0).any():
            continue
        im_sl = Image.fromarray(sl).resize((w, sl_h_scaled), Image.Resampling.NEAREST)
        arr = np.array(im_sl)
        y0 = int(round(cy_base - z * spacing))
        m = arr[..., 3] > 128
        sub = buf[y0 : y0 + sl_h_scaled, ox : ox + w]
        sub[m] = arr[m]

    alpha = buf[..., 3] > 128
    dil = alpha.copy()
    dil[1:, :] |= alpha[:-1, :]
    dil[:-1, :] |= alpha[1:, :]
    dil[:, 1:] |= alpha[:, :-1]
    dil[:, :-1] |= alpha[:, 1:]
    ring = dil & ~alpha

    res = np.zeros_like(buf)
    res[ring] = (26, 32, 38, 255)
    res[alpha] = buf[alpha]
    return Image.fromarray(res)


def main():
    p = argparse.ArgumentParser(description="Build sprite-stacked locomotive and coach strips.")
    p.add_argument("--out", type=Path, default=ROOT / "src" / "assets" / "strollers")
    p.add_argument("--inspect", type=Path, default=None)
    args = p.parse_args()

    v_loco = VoxelVolume(LOCO_W, TRAIN_L, TRAIN_H)
    sculpt_locomotive(v_loco)
    v_loco.bevel_edges(passes=1)
    v_loco.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.86)
    loco_strip = save_strip(v_loco, args.out / "train_loco.png")

    v_coach = VoxelVolume(COACH_W, TRAIN_L, TRAIN_H)
    sculpt_coach(v_coach)
    v_coach.bevel_edges(passes=1)
    v_coach.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.86)
    coach_strip = save_strip(v_coach, args.out / "train_coach.png")

    print(f"Saved train_loco.png and train_coach.png in {args.out}")

    if args.inspect is not None:
        im_loco = render_train_stack(loco_strip, LOCO_W, TRAIN_L, TRAIN_H)
        im_coach = render_train_stack(coach_strip, COACH_W, TRAIN_L, TRAIN_H)
        scale = 3
        up_loco = im_loco.resize((im_loco.width * scale, im_loco.height * scale), Image.Resampling.NEAREST)
        up_coach = im_coach.resize((im_coach.width * scale, im_coach.height * scale), Image.Resampling.NEAREST)

        # 2량 연결 프리뷰 시트 (객차 + 기관차)
        canvas = Image.new("RGBA", (up_coach.width + up_loco.width + 60, max(up_loco.height, up_coach.height) + 80), (168, 178, 172, 255))
        draw = ImageDraw.Draw(canvas)
        draw.rectangle([0, canvas.height - 95, canvas.width, canvas.height - 35], fill=(110, 118, 112, 255))
        draw.line([(0, canvas.height - 76), (canvas.width, canvas.height - 76)], fill=(216, 224, 212, 255), width=4)
        draw.line([(0, canvas.height - 50), (canvas.width, canvas.height - 50)], fill=(216, 224, 212, 255), width=4)

        canvas.alpha_composite(up_coach, (24, 34))
        canvas.alpha_composite(up_loco, (24 + up_coach.width - 18, 34))
        draw.text((20, 10), "PAW RALLY Sprite-Stacked Alpine Express (Coach + Locomotive, 3x)", fill=(24, 38, 34, 255))
        args.inspect.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(args.inspect)
        print("Saved train inspection:", args.inspect)


if __name__ == "__main__":
    main()
