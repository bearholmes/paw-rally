#!/usr/bin/env python3
"""PAW RALLY 야생 고라니 · 도심 킥라니 · 횡단보도 오리떼 Sprite-Stacking 슬라이스 스트립 생성 스크립트.

`.agents/skills/sprite-stacking/scripts/articulate.py`의 `VoxelVolume`을 사용하여:
1. 산길 방해꾼 야생 고라니 (`hazard_gorani.png`: 황갈색 코트, 큰 귀, 하얀 송곳니 엄니, 짧은 흰 꼬리)
2. 도심 방해꾼 무법 킥라니 (`hazard_kickrani.png`: 형광 옐로·블랙 공유 전동킥보드 + 선글라스·후드티 악동 라쿤 라이더)
3. 횡단보도 어미 오리 (`hazard_duck_mom.png`: 갈색 얼룩 깃털, 청록 날개 거울깃, 주걱 부리, 주황 물갈퀴)
4. 횡단보도 아기 오리 (`hazard_duckling.png`: 노란 솜털 볼·배와 진갈색 모자·등 무늬의 앙증맞은 새끼 오리)
를 고정 대칭 볼륨(W=32, L=42, H=40, 정면 = +y, 대칭 중심 cx=15.5)으로 생성한다.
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

HAZ_W = 32  # x: 0..31 (cx = 15.5)
HAZ_L = 42  # y: 0..41 (후면 0 .. 정면 +y = 41)
HAZ_H = 40  # z: 0..39 (지면 0 .. 상단 여유 39)


def sculpt_gorani(vol: VoxelVolume):
    """야생 고라니: 날렵한 다리 + 황갈색 몸통 + 쫑긋 큰 귀 + 시그니처 하얀 송곳니(엄니) 두 개!"""
    fur_main = (188, 122, 64)
    fur_back = (152, 92, 44)
    fur_belly = (238, 222, 196)
    hoof_dark = (42, 36, 34)
    ear_inner = (236, 184, 168)
    tusk_white = (252, 252, 248)
    eye_dark = (26, 22, 24)
    nose_dark = (38, 30, 30)

    # 1. 네 다리 (회전 시 깜빡이지 않도록 최소 3px 두께 보장, 역동적인 달리기 스탠스)
    # 앞다리 (좌 x=10..12, 우 x=19..21, 살짝 앞쪽 y=26..31)
    for lx0, lx1, ly in [(10.0, 13.0, 28.5), (18.0, 21.0, 26.5)]:
        vol.rrect_prism(lx0, lx1, ly - 1.5, ly + 1.5, 1, 3, r=1.0, col=hoof_dark)
        vol.tube(((lx0 + lx1) * 0.5, ly, 3), ((lx0 + lx1) * 0.5, 26.5, 13), 1.35, fur_main)

    # 뒷다리 (좌 x=10..13, 우 x=18..21, 뒤쪽 y=11..16)
    for lx0, lx1, ly in [(10.0, 13.0, 11.5), (18.0, 21.0, 13.5)]:
        vol.rrect_prism(lx0, lx1, ly - 1.5, ly + 1.5, 1, 3, r=1.0, col=hoof_dark)
        vol.tube(((lx0 + lx1) * 0.5, ly, 3), ((lx0 + lx1) * 0.5, 14.5, 14), 1.45, fur_main)

    # 2. 날렵하고 탄탄한 고라니 몸통 (x=9.5..21.5, y=11..29, z=12..21)
    vol.rrect_prism(9.5, 21.5, 11.0, 29.5, 12, 21, r=5.0, col=fur_main, taper_top=1.2, taper_bottom=1.4)
    # 등 중앙 진한 갈색 털 라인
    vol.rrect_prism(12.0, 19.0, 12.0, 27.0, 19, 21, r=3.0, col=fur_back)
    # 하얀 배 & 앞가슴 털
    vol.rrect_prism(11.5, 19.5, 14.0, 30.2, 12, 17, r=3.5, col=fur_belly)
    # 앙증맞은 하얀 엉덩이 꼬리 (y=8..11, z=17..21)
    vol.rrect_prism(13.5, 17.5, 8.2, 11.5, 17, 21, r=1.8, col=fur_belly)
    vol.rrect_prism(14.0, 17.0, 8.5, 11.0, 20, 22, r=1.2, col=fur_back)

    # 3. 길게 뻗어 올라온 사슴 목 (y=24..31, z=18..27)
    vol.tube((15.5, 25.5, 18), (15.5, 29.0, 26), 3.6, fur_main)
    vol.rrect_prism(13.2, 17.8, 27.5, 31.2, 18, 26, r=2.0, col=fur_belly)

    # 4. 고라니 머리 & 길쭉한 주둥이 (z=24..32, y=25..37)
    vol.rrect_prism(10.8, 20.2, 25.0, 33.5, 25, 32, r=4.2, col=fur_main, taper_top=1.5, taper_bottom=1.0)
    # 앞으로 뻗은 주둥이
    vol.rrect_prism(12.6, 18.4, 31.5, 37.2, 25, 29.5, r=2.4, col=fur_main)
    vol.rrect_prism(13.2, 17.8, 32.0, 36.8, 24.5, 26.5, r=2.0, col=fur_belly)
    # 까만 코
    vol.box(14.3, 16.7, 36.2, 37.6, 27.5, 29.2, nose_dark)

    # 초롱초롱한 양옆 눈
    for ex in [11.2, 19.8]:
        vol.box(ex - 0.6, ex + 0.6, 30.2, 32.0, 28.0, 30.0, eye_dark)
        vol.set(ex, 31.8, 29.8, (255, 255, 255))

    # 고라니 시그니처!! 입 양옆 아래로 삐죽 나온 하얀 송곳니(엄니, Tusks!) 2개 (z=21..25)
    for tx in [13.0, 18.0]:
        vol.box(tx - 0.6, tx + 0.6, 33.8, 35.4, 22.0, 25.5, tusk_white)
        vol.set(tx, 34.6, 21.5, tusk_white)

    # 5. 양옆 위로 활짝 솟은 큰 고라니 귀 (뿔 없음! 큰 나뭇잎 모양 귀, z=30..37)
    for side, base_x in [(-1, 11.2), (1, 19.8)]:
        for dz in range(0, 8):
            z = 30 + dz
            t = dz / 7.0
            spread = dz * 0.42 * side
            rx = max(1.0, 2.3 * math.sin(max(0.25, (1.0 - t * 0.72) * math.pi * 0.5)))
            ry = max(1.0, 1.8 * (1.0 - t * 0.45))
            ecx = base_x + spread
            ecy = 27.5 - dz * 0.1
            vol.rrect_prism(ecx - rx, ecx + rx, ecy - ry, ecy + ry, z, z, r=1.0, col=fur_back if dz >= 5 else fur_main)
            if 1 <= dz <= 5:
                vol.rrect_prism(ecx - rx * 0.55, ecx + rx * 0.55, ecy + 0.4, ecy + ry * 0.9, z, z, r=0.6, col=ear_inner)


def sculpt_kickrani(vol: VoxelVolume):
    """도심 킥라니: 형광 옐로·다크 공유 전동킥보드 + 청록 후드티 & 선글라스 쓴 악동 라쿤 라이더!"""
    tire_dark = (34, 36, 42)
    wheel_rim = (210, 218, 224)
    deck_dark = (46, 50, 58)
    scooter_neon = (245, 208, 32)   # 공유 전동킥보드 시그니처 비비드 옐로!
    scooter_hi = (255, 232, 88)
    handle_grip = (38, 40, 46)
    led_white = (255, 252, 204)
    tail_red = (248, 68, 68)

    # 악동 라쿤 라이더 컬러
    hoodie_main = (238, 92, 74)     # 눈에 확 띄는 스트리트 코랄레드 후드티 & 바람막이!
    hoodie_sh = (188, 58, 46)
    pants_col = (58, 76, 108)
    fur_grey = (138, 134, 140)
    fur_dark = (52, 48, 56)
    fur_white = (246, 246, 248)
    visor_dark = (22, 26, 34)
    visor_glint = (110, 224, 246)

    # 1. 전동 킥보드 앞·뒤 바퀴 (앞 y=35, 뒤 y=8, x=14..17, r=3.8)
    for cy in [8.5, 35.0]:
        vol.cyl_x(cy, 4.0, 3.8, 14, 17, tire_dark, material=MAT_MATTE)
        vol.cyl_x(cy, 4.0, 2.0, 14, 17, wheel_rim, material=MAT_CHROME)

    # 뒷바퀴 브레이크 펜더 & 빨간 브레이크등
    vol.rrect_prism(13.2, 17.8, 4.5, 11.0, 6.5, 8.5, r=1.8, col=scooter_neon)
    vol.box(14.2, 16.8, 4.2, 5.2, 7.0, 8.2, tail_red, emissive=True)

    # 2. 전동 킥보드 발판 데크 (Deck, x=11.5..19.5, y=10..33, z=4..6)
    vol.rrect_prism(11.5, 19.5, 10.0, 33.0, 4, 6, r=2.6, col=deck_dark, material=MAT_SATIN)
    # 데크 옆면 형광 옐로 스트라이프!
    vol.box(11.5, 12.4, 11.5, 31.5, 5, 6, scooter_neon)
    vol.box(18.6, 19.5, 11.5, 31.5, 5, 6, scooter_neon)

    # 3. 앞 스티어링 폴(기둥) & T자 핸들바 (회전 시 절대 안 끊기게 두께 3px!)
    vol.tube((15.5, 32.0, 6.0), (15.5, 35.0, 5.0), 1.5, scooter_neon, material=MAT_SATIN)
    vol.tube((15.5, 32.5, 6.5), (15.5, 29.8, 25.5), 1.4, scooter_neon, material=MAT_SATIN)
    # 전방 LED 헤드라이트
    vol.box(14.3, 16.7, 31.0, 32.4, 22.5, 24.5, led_white, emissive=True, material=MAT_GLASS)
    # T자 수평 핸들바 & 양쪽 검은 고무 그립 (x=7.5..23.5, y=29.8, z=25..26)
    vol.tube((8.0, 29.8, 25.5), (23.0, 29.8, 25.5), 1.2, scooter_hi, material=MAT_SATIN)
    vol.tube((7.2, 29.8, 25.5), (10.5, 29.8, 25.5), 1.4, handle_grip)
    vol.tube((20.5, 29.8, 25.5), (23.8, 29.8, 25.5), 1.4, handle_grip)

    # 4. 킥보드 위에 서서 질주하는 악동 라이더!
    # 두 다리 & 스니커즈 (데크 위에 앞뒤 스탠스로 탑승, z=7..14)
    for lx, ly in [(13.5, 22.5), (17.5, 17.5)]:
        vol.rrect_prism(lx - 1.6, lx + 1.6, ly - 2.2, ly + 2.5, 7, 9, r=1.2, col=fur_white)
        vol.rrect_prism(lx - 1.5, lx + 1.5, ly - 1.6, ly + 1.6, 9, 14, r=1.2, col=pants_col)

    # 줄무늬 복슬 라쿤 꼬리 (뒤로 바람에 날림! y=6..15, z=13..18)
    for seg in range(5):
        sy = 15.0 - seg * 2.0
        sz = 13.5 + seg * 0.7
        tcol = fur_dark if seg % 2 == 1 else fur_grey
        vol.rrect_prism(13.2, 17.8, sy - 1.4, sy + 1.4, sz - 1.4, sz + 1.4, r=1.4, col=tcol)

    # 스트리트 후드티 상체 (x=10.5..20.5, y=15.5..25.5, z=14..24)
    vol.rrect_prism(10.5, 20.5, 15.5, 25.5, 14, 24, r=4.2, col=hoodie_main)
    # 등 뒤 접힌 후드 모자 & 바람에 살짝 날리는 스트링
    vol.rrect_prism(11.5, 19.5, 13.5, 18.0, 21, 24, r=2.5, col=hoodie_sh)

    # 양팔을 뻗어 킥보드 T자 핸들바를 꽉 쥔 자세! (z=21..25)
    vol.tube((11.0, 22.0, 22.0), (9.2, 29.2, 25.2), 1.35, hoodie_main)
    vol.tube((20.0, 22.0, 22.0), (21.8, 29.2, 25.2), 1.35, hoodie_main)
    # 손(앞발) 그립
    vol.rrect_prism(8.0, 10.6, 28.5, 31.0, 24.5, 26.8, r=1.1, col=fur_dark)
    vol.rrect_prism(20.4, 23.0, 28.5, 31.0, 24.5, 26.8, r=1.1, col=fur_dark)

    # 5. 라이더 머리 (선글라스 쓴 시크한 악동 라쿤 + 노란 헬멧!)
    vol.rrect_prism(10.2, 20.8, 17.0, 28.2, 24, 32, r=4.8, col=fur_grey, taper_bottom=1.0)
    # 하얀 볼털 & 주둥이
    vol.rrect_prism(10.0, 21.0, 22.5, 28.5, 24, 27.5, r=4.0, col=fur_white)
    vol.rrect_prism(13.2, 17.8, 26.5, 30.2, 24.5, 27.5, r=2.0, col=fur_white)
    vol.box(14.5, 16.5, 29.5, 30.8, 26.5, 27.8, fur_dark)

    # 쿨한 일자형 미러 선글라스(Shades, z=27.5..29.8, y=27.2..29.2)!
    vol.rrect_prism(10.5, 20.5, 27.0, 29.2, 27.5, 29.8, r=1.5, col=visor_dark, material=MAT_GLASS)
    vol.box(11.8, 14.2, 28.8, 29.3, 28.6, 29.4, visor_glint, material=MAT_GLASS)
    vol.box(17.2, 19.0, 28.8, 29.3, 28.6, 29.4, visor_glint, material=MAT_GLASS)

    # 스포티한 노란 스케이트 헬멧 & 양옆 삐죽 나온 귀! (z=30..36)
    vol.rrect_prism(9.8, 21.2, 16.5, 28.5, 30, 35, r=5.2, col=scooter_neon, taper_top=2.2)
    vol.box(14.5, 16.5, 17.0, 28.6, 33, 35.5, fur_dark)  # 헬멧 가운데 블랙 레이싱 스트라이프!
    for ex0, ex1 in [(9.5, 12.2), (18.8, 21.5)]:
        vol.rrect_prism(ex0, ex1, 21.0, 24.5, 33, 36.5, r=1.2, col=fur_dark)


def sculpt_duck_mom(vol: VoxelVolume):
    """횡단보도 선두 어미 오리: 통통한 갈색 얼룩 깃털 + 청록·흰 거울깃 + 꼿꼿한 목과 주걱 부리 + 주황 물갈퀴!"""
    feather_main = (158, 118, 76)
    feather_buff = (214, 184, 138)
    feather_dark = (84, 58, 38)
    tail_cream = (238, 226, 202)
    speculum_blue = (48, 116, 156)
    speculum_white = (246, 244, 238)
    bill_amber = (208, 136, 54)
    bill_tip = (72, 56, 44)
    foot_orange = (234, 122, 38)
    eye_dark = (24, 20, 22)

    # 1. 주황색 물갈퀴 발 & 다리 (착지 기준선 z=1..3, 회전 시 끊김 없는 3px 이상 두께)
    for lx0, lx1, ly in [(10.5, 14.2, 20.5), (16.8, 20.5, 18.0)]:
        # 넓은 부채꼴 물갈퀴 발바닥
        vol.rrect_prism(lx0 - 0.6, lx1 + 0.6, ly - 2.0, ly + 3.2, 1, 2.6, r=1.2, col=foot_orange)
        vol.tube(((lx0 + lx1) * 0.5, ly, 2.5), ((lx0 + lx1) * 0.5, 19.5, 9.5), 1.45, foot_orange)

    # 2. 통통하고 유선형인 오리 몸통 (x=8.5..22.5, y=9.5..29.5, z=8..19)
    vol.rrect_prism(8.5, 22.5, 9.5, 29.5, 8, 18, r=5.6, col=feather_main, taper_top=1.3, taper_bottom=1.8)
    # 볼륨감 있는 밝은 황갈색 앞가슴 & 아랫배
    vol.rrect_prism(10.0, 21.0, 14.0, 30.2, 8, 15, r=4.6, col=feather_buff)
    # 등 윗면 진갈색 얼룩 깃털 패턴
    vol.rrect_prism(10.5, 20.5, 11.0, 25.5, 16, 19, r=3.8, col=feather_dark)
    for stripe_y in [13.5, 17.5, 21.5]:
        vol.rrect_prism(9.8, 21.2, stripe_y, stripe_y + 1.6, 15, 18.5, r=1.0, col=feather_buff)

    # 양옆 접힌 날개 & 청둥오리 특유의 흰 테두리 청록 거울깃(Speculum) 포인트!
    for wx0, wx1 in [(8.0, 10.2), (20.8, 23.0)]:
        vol.rrect_prism(wx0, wx1, 12.0, 24.5, 11, 17, r=1.2, col=feather_dark)
        vol.box(wx0, wx1, 14.0, 19.5, 12.2, 15.6, speculum_white)
        vol.box(wx0, wx1, 15.0, 18.5, 12.8, 15.0, speculum_blue)

    # 뒤쪽으로 살짝 치켜올라간 뾰족한 오리 꼬리깃 (y=5.5..11.5, z=12..17.5)
    vol.rrect_prism(11.2, 19.8, 6.2, 11.8, 11.5, 16.0, r=2.4, col=tail_cream, taper_top=1.0)
    vol.rrect_prism(12.2, 18.8, 5.5, 10.8, 13.5, 17.5, r=1.8, col=feather_dark)

    # 3. 꼿꼿하게 세운 우아한 오리 목 (y=24..29.5, z=15..25)
    vol.tube((15.5, 25.2, 15.0), (15.5, 27.6, 25.0), 3.5, feather_main)
    vol.rrect_prism(13.0, 18.0, 26.2, 29.6, 15.5, 24.5, r=2.0, col=feather_buff)

    # 4. 둥근 머리 + 진갈색 정수리 모자 & 과안선(눈 줄무늬) (z=24..31.5)
    vol.rrect_prism(11.0, 20.0, 23.2, 31.8, 24.0, 31.2, r=4.2, col=feather_buff, taper_top=1.3)
    # 진갈색 정수리 캡
    vol.rrect_prism(11.6, 19.4, 23.5, 31.2, 29.2, 31.8, r=3.2, col=feather_dark)
    # 양옆 눈과 눈을 가로지르는 어미 오리 특유의 진갈색 과안선
    for ex in [11.2, 19.8]:
        vol.box(ex - 0.5, ex + 0.5, 25.0, 31.0, 27.5, 28.8, feather_dark)
        vol.box(ex - 0.6, ex + 0.6, 27.5, 29.3, 27.5, 29.4, eye_dark)
        vol.set(ex, 29.0, 29.2, (255, 255, 255))

    # 5. 납작하고 큼직한 주걱 부리 (y=30.5..37.2, z=25.5..28.2)
    vol.rrect_prism(12.4, 18.6, 30.5, 37.2, 25.5, 28.0, r=2.4, col=bill_amber)
    vol.rrect_prism(13.8, 17.2, 35.6, 37.4, 26.0, 28.1, r=1.0, col=bill_tip)


def sculpt_duckling(vol: VoxelVolume):
    """어미 뒤를 졸졸 따라가는 아기 오리: 노란 솜털 볼·배 + 진갈색 모자·등 + 작은 날개 노란 점!"""
    down_yellow = (246, 210, 92)
    down_cream = (250, 230, 148)
    down_dark = (88, 64, 36)
    down_mid = (138, 104, 56)
    bill_dark = (176, 112, 48)
    foot_orange = (226, 118, 40)
    eye_dark = (22, 18, 20)

    # 1. 아장아장 걷는 작은 물갈퀴 발 (착지 기준선 z=1..2.5, 최소 3px 두께 보장)
    for lx0, lx1, ly in [(11.5, 14.6, 21.0), (16.4, 19.5, 18.8)]:
        vol.rrect_prism(lx0 - 0.4, lx1 + 0.4, ly - 1.6, ly + 2.4, 1, 2.4, r=1.0, col=foot_orange)
        vol.rrect_prism(lx0, lx1, ly - 1.2, ly + 1.4, 2, 6.5, r=1.0, col=foot_orange)

    # 2. 복슬복슬 동그란 솜털 몸통 (x=10.2..20.8, y=12.5..26.5, z=6..14.5)
    vol.rrect_prism(10.2, 20.8, 12.5, 26.5, 6.0, 14.5, r=4.6, col=down_yellow, taper_bottom=1.2)
    # 뽀얀 크림옐로 앞가슴 & 배
    vol.rrect_prism(11.4, 19.6, 16.0, 27.0, 6.0, 12.5, r=3.8, col=down_cream)
    # 진갈색 등판 솜털 + 아기 청둥오리 특유의 등 양옆 노란 솜털 반점!
    vol.rrect_prism(11.0, 20.0, 12.8, 23.8, 11.0, 14.8, r=3.6, col=down_dark)
    for sx0, sx1 in [(10.2, 12.2), (18.8, 20.8)]:
        vol.rrect_prism(sx0, sx1, 16.5, 20.2, 10.2, 12.8, r=1.0, col=down_yellow)
    # 앙증맞은 솜털 꽁지 (y=10.2..13.5, z=10..13.8)
    vol.rrect_prism(12.8, 18.2, 10.2, 13.5, 10.0, 13.8, r=1.8, col=down_mid)

    # 3. 동글동글 큰 아기 오리 머리 (x=10.8..20.2, y=20.0..28.8, z=13.5..21.5)
    vol.rrect_prism(10.8, 20.2, 20.0, 28.8, 13.5, 21.2, r=4.4, col=down_yellow, taper_top=1.2)
    # 진갈색 베레모 같은 정수리 솜털 캡 & 뒷목 라인
    vol.rrect_prism(11.5, 19.5, 20.2, 28.2, 18.8, 21.6, r=3.2, col=down_dark)
    vol.rrect_prism(12.8, 18.2, 19.6, 22.5, 14.0, 19.5, r=1.8, col=down_dark)

    # 초롱초롱한 눈 & 귀여운 눈 옆 과안선
    for ex in [11.0, 20.0]:
        vol.box(ex - 0.5, ex + 0.5, 22.2, 27.6, 16.8, 18.0, down_dark)
        vol.box(ex - 0.6, ex + 0.6, 24.8, 26.6, 16.8, 18.8, eye_dark)
        vol.set(ex, 26.2, 18.5, (255, 255, 255))

    # 4. 작고 앙증맞은 아기 주걱 부리 (y=27.8..32.2, z=15.2..17.4)
    vol.rrect_prism(13.0, 18.0, 27.8, 32.2, 15.2, 17.4, r=1.8, col=bill_dark)


def save_strip(vol: VoxelVolume, out_path: Path) -> np.ndarray:
    rgba = vol.to_rgba_volume()
    strip = np.concatenate(list(rgba), axis=1)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(strip).save(out_path, optimize=True)
    return strip


def render_angle(strip: np.ndarray, angle_deg: float, squash: float = 0.66, spacing: float = 1.15) -> Image.Image:
    count = HAZ_H
    w = HAZ_W
    h = HAZ_L
    rad = math.radians(angle_deg)
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)

    bw, bh = 76, 88
    cx_dst = bw * 0.5
    cy_base = bh - 22
    cx_src = (w - 1) * 0.5
    cy_src = (h - 1) * 0.5

    out_buf = np.zeros((bh, bw, 4), dtype=np.uint8)
    half_ext = 30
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
    p = argparse.ArgumentParser(description="Build Gorani and Kickrani sprite-stacking strips.")
    p.add_argument("--out", type=Path, default=ROOT / "src" / "assets" / "strollers")
    p.add_argument("--inspect", type=Path, default=None)
    args = p.parse_args()

    v_gorani = VoxelVolume(HAZ_W, HAZ_L, HAZ_H)
    sculpt_gorani(v_gorani)
    v_gorani.bevel_edges(passes=1)
    v_gorani.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.88)
    gorani_strip = save_strip(v_gorani, args.out / "hazard_gorani.png")

    v_kick = VoxelVolume(HAZ_W, HAZ_L, HAZ_H)
    sculpt_kickrani(v_kick)
    v_kick.bevel_edges(passes=1)
    v_kick.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.88)
    kick_strip = save_strip(v_kick, args.out / "hazard_kickrani.png")

    v_duck_mom = VoxelVolume(HAZ_W, HAZ_L, HAZ_H)
    sculpt_duck_mom(v_duck_mom)
    v_duck_mom.bevel_edges(passes=1)
    v_duck_mom.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.88)
    duck_mom_strip = save_strip(v_duck_mom, args.out / "hazard_duck_mom.png")

    v_duckling = VoxelVolume(HAZ_W, HAZ_L, HAZ_H)
    sculpt_duckling(v_duckling)
    v_duckling.bevel_edges(passes=1)
    v_duckling.shade_surface(warm_top=1.14, cool_shadow=0.80, z_ao_min=0.90)
    duckling_strip = save_strip(v_duckling, args.out / "hazard_duckling.png")

    print(
        f"Saved hazard_gorani.png, hazard_kickrani.png, hazard_duck_mom.png, hazard_duckling.png in {args.out}"
    )

    if args.inspect is not None:
        angles = [0, -40, -85, -140, 180, 90, 40]
        scale = 3
        col_w, row_h = 230, 280
        rows = [
            ("Gorani (Mountain)", gorani_strip, (214, 224, 202, 255)),
            ("Kickrani (City E-Scooter)", kick_strip, (206, 216, 214, 255)),
            ("DuckMom (Crosswalk Leader)", duck_mom_strip, (204, 214, 212, 255)),
            ("Duckling (Crosswalk Flock)", duckling_strip, (204, 214, 212, 255)),
        ]
        sheet = Image.new("RGBA", (col_w * len(angles), row_h * len(rows) + 50), (235, 242, 238, 255))
        draw = ImageDraw.Draw(sheet)
        draw.text((20, 14), "PAW RALLY Hazards Inspection (Gorani, Kickrani, Duck Mom & Duckling)", fill=(24, 44, 38, 255))

        for r_idx, (label, strip, bg_col) in enumerate(rows):
            for c_idx, ang in enumerate(angles):
                x0 = c_idx * col_w
                y0 = 44 + r_idx * row_h
                draw.rounded_rectangle([x0 + 8, y0 + 8, x0 + col_w - 8, y0 + row_h - 8], radius=12, fill=bg_col)
                im = render_angle(strip, ang)
                up = im.resize((im.width * scale, im.height * scale), Image.Resampling.NEAREST)
                ox = x0 + (col_w - up.width) // 2
                oy = y0 + 18
                sheet.alpha_composite(up, (ox, oy))
                ground_y = oy + (im.height - 22 + 8) * scale
                cx_line = ox + int(im.width * 0.5 * scale)
                draw.line([(x0 + 14, ground_y), (x0 + col_w - 14, ground_y)], fill=(210, 60, 60, 130), width=1)
                draw.line([(cx_line, oy + 16), (cx_line, ground_y + 6)], fill=(40, 150, 80, 120), width=1)
                draw.text((x0 + 16, y0 + 14), f"{label.split()[0]} {ang} deg", fill=(30, 48, 44, 255))

        args.inspect.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(args.inspect)
        print("Saved hazard inspection:", args.inspect)


if __name__ == "__main__":
    main()
