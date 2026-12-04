#!/usr/bin/env python3
"""PAW RALLY 도심 공사장 덤프트럭 Sprite-Stacking 슬라이스 스트립 생성 스크립트.

`.agents/skills/sprite-stacking/scripts/articulate.py`의 `VoxelVolume`을 사용하여
개모차·열차와 동일한 부감률(SQUASH=0.66, SPACING=1.15) 및 1px 외곽선 톤에 맞는
고디테일 6륜 공사 덤프트럭(`worksite_truck.png`) 슬라이스 스트립을 생성한다.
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

TRUCK_W = 40  # x: 0..39 (대칭 중심축 cx = 19.5)
TRUCK_L = 86  # y: 0(후미 테일게이트) .. 85(전면 범퍼, 정면 = +y)
TRUCK_H = 42  # z: 0(지면) .. 41(지붕 경광등 상단)


def sculpt_worksite_truck(vol: VoxelVolume):
    """6륜 중장비 공사 덤프트럭: 강철 범퍼·라디에이터 그릴 + 운전석 캡·사이드미러·경광등 + 리브 적재함 & 모래 더미."""
    tire_dark = (34, 38, 42)
    wheel_rim = (196, 204, 210)
    wheel_hub = (88, 96, 104)
    chassis_dark = (46, 50, 56)
    steel_mid = (98, 106, 114)
    bumper_dark = (52, 56, 62)

    # 중장비 시그니처 캐터필러 앰버 옐로 팔레트
    cab_yellow = (238, 174, 48)
    cab_dark = (192, 132, 30)
    cab_light = (250, 204, 92)
    bed_yellow = (226, 162, 44)
    bed_rib = (246, 192, 74)
    bed_inner = (128, 96, 48)

    # 유리·라이트·모래 적재물 컬러
    glass_dark = (40, 72, 84)
    glass_mid = (62, 106, 118)
    glass_glint = (186, 236, 242)
    headlight = (255, 248, 196)
    taillight = (238, 66, 56)
    beacon_orange = (255, 136, 28)
    beacon_core = (255, 224, 120)
    sand_main = (218, 192, 144)
    sand_hi = (240, 220, 178)
    sand_sh = (176, 148, 104)

    # 1. 하부 강철 메인 샤시 프레임 & 연료탱크 (z=6..11)
    vol.rrect_prism(6, 33, 6, 80, 6, 11, r=2.5, col=chassis_dark, material=MAT_SATIN)
    # 측면 원통형 연료탱크 & 공구함 (y=41..51, z=6..11)
    vol.rrect_prism(3.5, 8.5, 41, 51, 6, 11, r=2.0, col=steel_mid, material=MAT_CHROME)
    vol.rrect_prism(30.5, 35.5, 41, 51, 6, 11, r=2.0, col=steel_mid, material=MAT_SATIN)

    # 2. 6륜 대형 중장비 타이어 (전륜 1축 cy=67.5 + 후륜 복륜 2축 cy=15.5, 28.5)
    for cy in [15.5, 28.5, 67.5]:
        for x0, x1 in [(2, 6), (33, 37)]:
            vol.cyl_x(cy, 5.8, 5.4, x0, x1, tire_dark, material=MAT_MATTE)
            vol.cyl_x(cy, 5.8, 3.0, x0, x1, wheel_rim, material=MAT_CHROME)
            vol.cyl_x(cy, 5.8, 1.4, x0, x1, wheel_hub, material=MAT_SATIN)
        # 차축
        vol.cyl_x(cy, 5.8, 1.3, 6, 33, chassis_dark, material=MAT_SATIN)

    # 후륜 머드가드 흙받이 아치
    for x0, x1 in [(2.5, 7.5), (31.5, 36.5)]:
        vol.rrect_prism(x0, x1, 8.5, 35.5, 10.5, 12.5, r=1.5, col=chassis_dark)

    # 3. 전면 헤비듀티 강철 범퍼 & 안전 사선 포인트 & 헤드라이트 (y=77..83, z=5..12)
    vol.rrect_prism(4, 35, 77, 83, 5, 11, r=3.0, col=bumper_dark, material=MAT_SATIN)
    # 범퍼 양 끝 노란 경고 마킹
    for bx0, bx1 in [(5, 10), (29, 34)]:
        vol.box(bx0, bx1, 82, 83, 6, 9, cab_yellow)
    # 번호판
    vol.box(16, 23, 82, 83, 6, 9, (242, 244, 238))

    # 4. 보닛(엔진룸 후드) & 라디에이터 그릴 (y=68..81, z=11..22)
    vol.rrect_prism(5, 34, 67, 81.5, 11, 21, r=4.0, col=cab_yellow, taper_top=1.0)
    # 전륜 펜더 볼륨 아치 (x=2.5..6.5, 32.5..36.5, y=61..74, z=10..15)
    for fx0, fx1 in [(2.5, 6.5), (32.5, 36.5)]:
        vol.rrect_prism(fx0, fx1, 61, 74, 10, 15, r=2.0, col=cab_dark)
        # 승하차 발판 스텝
        vol.box(fx0, fx1, 53, 60, 7, 9, steel_mid, material=MAT_CHROME)

    # 보닛 윗면 입체 파워돔 리지
    vol.rrect_prism(10, 29, 68, 79.5, 21, 22, r=2.5, col=cab_light)

    # 전면 대형 블랙·크롬 라디에이터 그릴 & 트윈 사각 헤드라이트
    vol.rrect_prism(11, 28, 80.5, 82.0, 12, 19, r=1.5, col=chassis_dark, material=MAT_SATIN)
    vol.engrave(12, 27, 81, 82, 13, 18, wheel_rim, axis="z", step=2, width=1)
    for hx0, hx1 in [(6, 10), (29, 33)]:
        vol.box(hx0, hx1, 80.5, 82.0, 13, 17, headlight, emissive=True, material=MAT_GLASS)
        vol.box(hx0, hx1, 80.5, 82.0, 11, 12, beacon_orange, emissive=True)

    # 5. 운전석 캡(Cabin, y=50..70, z=11..34)
    for z in range(11, 35):
        # z=22 이상 유리창 구간은 앞쪽이 완만하게 뒤로 경사(Windshield rake!)
        rake_front = 0.0 if z <= 21 else (z - 21) * 0.42
        inset_x = 0.0 if z <= 22 else (z - 22) * 0.14
        col = cab_light if z >= 32 else cab_yellow
        vol.rrect_prism(5 + inset_x, 34 - inset_x, 50, 70.5 - rake_front, z, z, r=3.5, col=col)

    # 전면 파노라마 윈드실드 & 좌우 도어 유리창 (z=22..30)
    for z in range(22, 31):
        rake_front = (z - 21) * 0.42
        fy = int(round(70.5 - rake_front))
        vol.box(8, 31, fy - 2, fy, z, z, glass_dark, material=MAT_GLASS)
        vol.box(9, 30, fy - 1, fy, z, z, glass_mid, material=MAT_GLASS)
        if z in (26, 27, 28):
            vol.box(10, 15, fy - 1, fy, z, z, glass_glint, material=MAT_GLASS)
            vol.box(25, 28, fy - 1, fy, z, z, glass_glint, material=MAT_GLASS)

        # 좌·우 측면 운전석/조수석 창문
        ix = int(round(5 + (z - 22) * 0.14))
        vol.box(ix, ix + 1, 54, fy - 4, z, z, glass_dark, material=MAT_GLASS)
        vol.box(39 - 1 - ix, 39 - ix, 54, fy - 4, z, z, glass_dark, material=MAT_GLASS)
        if 23 <= z <= 29:
            vol.box(ix, ix + 1, 56, fy - 5, z, z, glass_mid, material=MAT_GLASS)
            vol.box(39 - 1 - ix, 39 - ix, 56, fy - 5, z, z, glass_mid, material=MAT_GLASS)

    # 도어 핸들 & 사이드미러 암 + 대형 중장비 사이드미러 (x=1..4, 35..38)
    for mx0, mx1, arm_x in [(1.5, 4.0, 4.5), (35.0, 37.5, 34.5)]:
        vol.box(arm_x - 0.5, arm_x + 0.5, 65, 67, 23, 29, chassis_dark)
        vol.rrect_prism(mx0, mx1, 64.5, 67.5, 23, 30, r=1.0, col=chassis_dark, material=MAT_SATIN)

    # 캡 지붕 선바이저 & 트윈 오렌지 경광등 바 (z=34..39)
    vol.rrect_prism(8, 31, 64, 67.5, 32, 33, r=1.2, col=cab_dark)
    vol.rrect_prism(11, 28, 57, 62, 34, 36, r=1.2, col=chassis_dark, material=MAT_SATIN)
    for bx0, bx1 in [(12, 17), (22, 27)]:
        vol.rrect_prism(bx0, bx1, 57.5, 61.5, 36, 39, r=1.5, col=beacon_orange, emissive=True, material=MAT_GLASS)
        vol.box(bx0 + 1, bx1 - 1, 58.5, 60.5, 37, 38, beacon_core, emissive=True)

    # 캡 뒤쪽 수직 배기구 스택 파이프 (x=6..8, y=48..50, z=12..36)
    vol.tube((7.0, 49.0, 12.0), (7.0, 49.0, 36.0), 1.3, steel_mid, material=MAT_CHROME)
    vol.tube((7.0, 49.0, 36.0), (6.2, 48.0, 38.0), 1.2, chassis_dark, material=MAT_CHROME)

    # 6. 대형 덤프 적재함(Dump Bed, x=3..36, y=4..47, z=12..29) + 상단 캡 보호 캐노피
    # 적재함 바닥 & 외벽
    vol.rrect_prism(3.5, 35.5, 4.0, 47.5, 12, 15, r=2.0, col=cab_dark)
    vol.rrect_prism(3.5, 35.5, 4.0, 47.5, 15, 28, r=2.2, col=bed_yellow, wall=3.2)
    # 적재함 상단 두꺼운 강철 보강 림 테두리
    vol.rrect_prism(3.0, 36.0, 3.5, 48.0, 27, 29, r=2.2, col=bed_rib, wall=3.5)
    # 적재함 앞쪽 운전석 지붕 위를 살짝 덮는 프로텍터 실드(Headache rack, y=45..52, z=28..32)
    vol.rrect_prism(4.5, 34.5, 45.0, 52.5, 29, 31, r=2.0, col=bed_rib)

    # 적재함 좌·우 외벽 수직 강철 보강 리브(Ribs) 5줄 — 3D 요철 입체감 극대화!
    for ry in [9, 17, 25, 33, 41]:
        vol.box(2.5, 4.5, ry - 1.2, ry + 1.2, 14, 28, bed_rib)
        vol.box(34.5, 36.5, ry - 1.2, ry + 1.2, 14, 28, bed_rib)

    # 후미 테일게이트 리브 & 브레이크등 + 노란/검정 안전 반사판
    for rx in [9, 16, 23, 30]:
        vol.box(rx - 1.0, rx + 1.0, 3.2, 5.0, 15, 27, cab_dark)
    for tx0, tx1 in [(5, 10), (29, 34)]:
        vol.box(tx0, tx1, 3.5, 5.0, 9, 12, taillight, emissive=True)
    for sx in range(12, 28, 4):
        vol.box(sx, sx + 1, 3.5, 4.5, 10, 12, cab_yellow)

    # 7. 적재함 내부 가득 실린 입체 모래·자갈 더미 (z=16..34)
    vol.box(6.5, 32.5, 7.0, 44.5, 15, 25, bed_inner)
    vol.box(6.5, 32.5, 7.0, 44.5, 24, 27, sand_sh)
    for cx, cy, cz, rx, ry, rz, sd in [
        (19.5, 16.5, 27.5, 11.5, 9.0, 5.2, 101),
        (19.5, 28.0, 28.5, 12.0, 10.0, 6.2, 107),
        (18.5, 38.0, 27.2, 11.2, 8.2, 5.0, 113),
    ]:
        vol.foliage_tuft(cx, cy, cz, rx=rx, ry=ry, rz=rz, col_main=sand_main, col_hi=sand_hi, col_sh=sand_sh, seed=sd, jitter=0.22)


def save_strip(vol: VoxelVolume, out_path: Path) -> np.ndarray:
    rgba = vol.to_rgba_volume()
    strip = np.concatenate(list(rgba), axis=1)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(strip).save(out_path, optimize=True)
    return strip


def render_truck_angle(strip: np.ndarray, angle_deg: float, squash: float = 0.66, spacing: float = 1.15) -> Image.Image:
    count = TRUCK_H
    w = TRUCK_W
    h = TRUCK_L
    rad = math.radians(angle_deg)
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)

    bw, bh = 116, 132
    cx_dst = bw * 0.5
    cy_base = bh - 48
    cx_src = (w - 1) * 0.5
    cy_src = (h - 1) * 0.5

    out_buf = np.zeros((bh, bw, 4), dtype=np.uint8)
    half_ext = 52
    dy_grid, dx_grid = np.mgrid[-half_ext : half_ext + 1, -half_ext : half_ext + 1]

    for z in range(count):
        sl = strip[:, z * w : (z + 1) * w]
        if not (sl[..., 3] > 0).any():
            continue
        cy = cy_base - z * spacing
        py = np.round(cy + dy_grid * squash).astype(np.int32)
        px = np.round(cx_dst + dx_grid).astype(np.int32)
        sx = np.round(cx_src + dx_grid * cos_a + dy_grid * sin_a).astype(np.int32)
        sy = np.round(cy_src - dx_grid * sin_a + dy_grid * cos_a).astype(np.int32)

        valid = (sx >= 0) & (sx < w) & (sy >= 0) & (sy < h) & (px >= 0) & (px < bw) & (py >= 0) & (py < bh)
        vy, vx = np.nonzero(valid)
        tex = sl[sy[vy, vx], sx[vy, vx]]
        opaque = tex[:, 3] > 128
        if np.any(opaque):
            out_buf[py[vy, vx][opaque], px[vy, vx][opaque]] = tex[opaque]

    alpha = out_buf[..., 3] > 128
    dil = alpha.copy()
    dil[1:, :] |= alpha[:-1, :]
    dil[:-1, :] |= alpha[1:, :]
    dil[:, 1:] |= alpha[:, :-1]
    dil[:, :-1] |= alpha[:, 1:]
    ring = dil & ~alpha

    res = np.zeros((bh, bw, 4), dtype=np.uint8)
    res[ring] = (26, 32, 38, 255)
    res[alpha] = out_buf[alpha]
    return Image.fromarray(res)


def main():
    p = argparse.ArgumentParser(description="Build Paw Rally worksite dump truck sprite-stacking strip.")
    p.add_argument("--out", type=Path, default=ROOT / "src" / "assets" / "strollers")
    p.add_argument("--inspect", type=Path, default=None)
    args = p.parse_args()

    vol = VoxelVolume(TRUCK_W, TRUCK_L, TRUCK_H)
    sculpt_worksite_truck(vol)
    vol.bevel_edges(passes=1)
    vol.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.86)
    strip = save_strip(vol, args.out / "worksite_truck.png")
    print(f"Saved worksite_truck.png ({strip.shape[1]}x{strip.shape[0]}) in {args.out}")

    if args.inspect is not None:
        angles = [-23.5, -45.0, 0.0, 35.0, -90.0, 145.0]
        scale = 3
        col_w, row_h = 370, 430
        cols = 3
        rows = 2
        sheet = Image.new("RGBA", (col_w * cols, row_h * rows + 50), (207, 194, 168, 255))
        draw = ImageDraw.Draw(sheet)
        draw.text((20, 14), "PAW RALLY Sprite-Stacked Worksite Dump Truck Check (-23.5 deg = In-Game Angle)", fill=(34, 42, 38, 255))
        for idx, ang in enumerate(angles):
            c = idx % cols
            r = idx // cols
            x0, y0 = c * col_w, 44 + r * row_h
            draw.rounded_rectangle([x0 + 8, y0 + 8, x0 + col_w - 8, y0 + row_h - 8], radius=12, fill=(192, 180, 154, 255))
            im = render_truck_angle(strip, ang)
            up = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
            px = x0 + (col_w - up.width) // 2
            py = y0 + 24
            sheet.alpha_composite(up, (px, py))
            sheet.alpha_composite(im, (x0 + col_w - im.width - 10, y0 + 12))
            draw.text((x0 + 18, y0 + 14), f"Truck {ang} deg", fill=(32, 42, 38, 255))
        args.inspect.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(args.inspect)
        print("Saved truck inspection:", args.inspect)


if __name__ == "__main__":
    main()
