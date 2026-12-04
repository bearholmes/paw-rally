#!/usr/bin/env python3
"""PAW RALLY 공식 개모차 + 반려동물 16종(주인공 4종 + 일반 12종) Sprite-Stacking 에셋 생성 스크립트.

`.agents/skills/sprite-stacking/scripts/articulate.py`의 `VoxelVolume`을 사용하여:
1. 공통 3륜 개모차 섀시 슬라이스 스트립 (`stroller_chassis.png`)
2. 유모차 바구니·차양막 패브릭 휘도 슬라이스 스트립 (`stroller_fabric.png` — 런타임 컬러 틴팅용)
3. 주인공 4종(밍키·몽실·소풍이·루피) + 일반 12종 = 총 16종 탑승 캐릭터 슬라이스 스트립 (`{breed}.png`)
을 동일한 정규화 규격 (W=34, L=46, H=42, 대칭 중심축 cx=16.5, 바닥 기준선 z=1)으로 생성한다.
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

from articulate import MAT_CHROME, MAT_MATTE, MAT_SATIN, VoxelVolume  # noqa: E402

# 고정 볼륨 규격 (모든 품종·프레임이 100% 동일한 슬라이스 크기와 회전 중심을 공유)
VOL_W = 34  # x: 0..33 (수평 대칭 중심축 cx = 16.5)
VOL_L = 46  # y: 0..45 (후면 핸들바 y=2 .. 전면 앞바퀴 y=42, 정면 = +y)
VOL_H = 42  # z: 0..41 (바닥 타이어 접지선 z=1 .. 귀/꼬리 여유 상단 z=41)

# 태그 상수
TAG_EMPTY = 0
TAG_FABRIC = 1
TAG_CHASSIS = 2
TAG_RIDER = 3


class TaggedStrollerVolume(VoxelVolume):
    """각 복셀이 패브릭(1), 섀시(2), 탑승 캐릭터(3) 중 어느 레이어인지 함께 기록하는 볼륨."""

    def __init__(self, W: int = VOL_W, L: int = VOL_L, H: int = VOL_H):
        super().__init__(W, L, H)
        self.tag = np.zeros((self.H, self.L, self.W), dtype=np.uint8)
        self.current_tag = TAG_CHASSIS

    def _sync_tag(self, prev_occ: np.ndarray):
        added = self.occ & ~prev_occ
        removed = ~self.occ & prev_occ
        self.tag[added] = self.current_tag
        self.tag[removed] = TAG_EMPTY

    def set_layer(self, tag_id: int):
        self.current_tag = tag_id

    def paint_box(self, x0, x1, y0, y1, z0, z1, col, **kwargs):
        xa = max(0, int(math.floor(min(x0, x1))))
        xb = min(self.W - 1, int(math.ceil(max(x0, x1))))
        ya = max(0, int(math.floor(min(y0, y1))))
        yb = min(self.L - 1, int(math.ceil(max(y0, y1))))
        za = max(0, int(math.floor(min(z0, z1))))
        zb = min(self.H - 1, int(math.ceil(max(z0, z1))))
        self.box(x0, x1, y0, y1, z0, z1, col, **kwargs)
        if kwargs.get("fill", True) and xa <= xb and ya <= yb and za <= zb:
            self.tag[za : zb + 1, ya : yb + 1, xa : xb + 1] = self.current_tag

    def paint_rrect(self, x0, x1, y0, y1, z0, z1, r: float, col, **kwargs):
        # 덮어쓰기된 복셀도 현재 태그로 갱신하기 위해 임시 볼륨 마스크 활용
        tmp = VoxelVolume(self.W, self.L, self.H)
        tmp.rrect_prism(x0, x1, y0, y1, z0, z1, r, col, **kwargs)
        m = tmp.occ
        if kwargs.get("fill", True):
            self.occ[m] = True
            self.rgb[m] = tmp.rgb[m]
            self.emi[m] = tmp.emi[m]
            self.mat[m] = tmp.mat[m]
            self.tag[m] = self.current_tag
        else:
            self.occ[m] = False
            self.tag[m] = TAG_EMPTY

    def paint_cyl_x(self, cy, cz, r, x0, x1, col, **kwargs):
        tmp = VoxelVolume(self.W, self.L, self.H)
        tmp.cyl_x(cy, cz, r, x0, x1, col, **kwargs)
        m = tmp.occ
        self.occ[m] = True
        self.rgb[m] = tmp.rgb[m]
        self.mat[m] = tmp.mat[m]
        self.tag[m] = self.current_tag

    def paint_tube(self, p0, p1, r, col, **kwargs):
        tmp = VoxelVolume(self.W, self.L, self.H)
        tmp.tube(p0, p1, r, col, **kwargs)
        m = tmp.occ
        self.occ[m] = True
        self.rgb[m] = tmp.rgb[m]
        self.mat[m] = tmp.mat[m]
        self.tag[m] = self.current_tag

    def paint_tuft(self, cx, cy, cz, rx, ry, rz, col_main, col_hi=None, col_sh=None, **kwargs):
        tmp = VoxelVolume(self.W, self.L, self.H)
        tmp.foliage_tuft(cx, cy, cz, rx, ry, rz, col_main, col_hi=col_hi, col_sh=col_sh, **kwargs)
        m = tmp.occ
        self.occ[m] = True
        self.rgb[m] = tmp.rgb[m]
        self.mat[m] = tmp.mat[m]
        self.tag[m] = self.current_tag

    def paint_voxel(self, x: float, y: float, z: float, col, material: int = MAT_MATTE):
        xi, yi, zi = int(round(x)), int(round(y)), int(round(z))
        if 0 <= xi < self.W and 0 <= yi < self.L and 0 <= zi < self.H:
            self.occ[zi, yi, xi] = True
            self.rgb[zi, yi, xi] = col
            self.mat[zi, yi, xi] = material
            self.tag[zi, yi, xi] = self.current_tag


def sculpt_stroller(vol: TaggedStrollerVolume):
    """컨셉 이미지 기반 3륜 스포츠 개모차 조형 (패브릭 레이어는 중립 그레이 톤으로 기록해 런타임 컬러 틴팅 지원)."""
    frame_dark = (50, 50, 60)
    frame_mid = (84, 84, 98)
    grip_col = (36, 36, 44)
    tire_col = (38, 38, 46)
    rim_col = (240, 216, 172)
    hub_col = (66, 58, 56)
    stripe_cream = (252, 240, 210)
    cushion_dark = (34, 48, 52)

    # 패브릭 휘도 기준값 (런타임에 color * (val / 205) 로 곱해 채도·명암 모두 선명하게 발색)
    fab_dark = (162, 162, 162)
    fab_main = (205, 205, 205)
    fab_rim = (232, 232, 232)

    # 1. CHASSIS: 뒷바퀴 2개 + 앞바퀴 1개 + 프레임
    vol.set_layer(TAG_CHASSIS)
    for x0, x1 in [(2, 4), (29, 31)]:
        vol.paint_cyl_x(14.0, 7.0, 6.2, x0, x1, tire_col)
        vol.paint_cyl_x(14.0, 7.0, 4.1, x0, x1, rim_col)
        for ang in [0.4, 1.97, 3.54, 5.11]:
            sy = 14.0 + math.cos(ang) * 2.7
            sz = 7.0 + math.sin(ang) * 2.7
            for xx in [x0, x1]:
                vol.paint_voxel(xx, sy, sz, hub_col)
        vol.paint_cyl_x(14.0, 7.0, 1.4, x0, x1, hub_col, material=MAT_SATIN)

    # 뒷차축
    vol.paint_cyl_x(14.0, 7.0, 1.2, 4, 29, frame_dark, material=MAT_SATIN)

    # 앞바퀴 (중심 x=15..18, cy=38.5, cz=5.0, r=4.4)
    vol.paint_cyl_x(38.5, 5.0, 4.4, 15, 18, tire_col)
    vol.paint_cyl_x(38.5, 5.0, 2.6, 15, 18, rim_col)
    for xx in [15, 18]:
        vol.paint_voxel(xx, 38.5, 5.0, hub_col, material=MAT_SATIN)

    # 앞바퀴 포크 & 펜더
    vol.paint_box(14, 19, 36, 40, 9, 10, frame_dark, material=MAT_SATIN)
    vol.paint_tube((14.0, 34, 9.5), (14.0, 38.5, 5.5), 0.9, frame_dark, material=MAT_SATIN)
    vol.paint_tube((19.0, 34, 9.5), (19.0, 38.5, 5.5), 0.9, frame_dark, material=MAT_SATIN)

    # 하부 섀시 연결 프레임 바
    vol.paint_tube((6, 14, 7.5), (14.5, 35, 9.0), 1.1, frame_dark, material=MAT_SATIN)
    vol.paint_tube((27, 14, 7.5), (18.5, 35, 9.0), 1.1, frame_dark, material=MAT_SATIN)

    # 2. FABRIC & STRIPE: 개모차 바구니 (x=6..27, y=11..35, z=9..20)
    vol.set_layer(TAG_FABRIC)
    vol.paint_rrect(6, 27, 11, 35, 9, 11, r=5.0, col=fab_dark, taper_bottom=1.8)
    vol.paint_rrect(6, 27, 11, 35, 11, 13, r=5.0, col=fab_dark, wall=2.4)

    # 가운데 크림 스트라이프는 고정 색상(TAG_CHASSIS)으로 언제나 산뜻한 투톤 유지!
    vol.set_layer(TAG_CHASSIS)
    vol.paint_rrect(6, 27, 11, 35, 14, 15, r=5.2, col=stripe_cream, wall=2.4)

    vol.set_layer(TAG_FABRIC)
    vol.paint_rrect(6, 27, 11, 35, 16, 18, r=5.4, col=fab_main, wall=2.4)
    # 상단 폭신한 바구니 림 테두리
    vol.paint_rrect(5, 28, 10, 36, 18, 20, r=5.8, col=fab_rim, wall=2.8)

    # 바구니 안쪽 어두운 쿠션 바닥
    vol.set_layer(TAG_CHASSIS)
    vol.paint_rrect(8.5, 24.5, 13.5, 32.5, 11, 13, r=3.0, col=cushion_dark)

    # 3. FABRIC: 뒤쪽 접힌 주름 차양막 (Folded Canopy, y=9..19, z=20..28)
    vol.set_layer(TAG_FABRIC)
    for z in range(20, 29):
        dz = z - 20
        y_back = 9.5 + dz * 0.25
        y_front = 19.5 - dz * 0.55
        inset_x = dz * 0.35
        if y_front > y_back:
            col = fab_dark if dz % 3 == 0 else fab_main
            vol.paint_rrect(6 + inset_x, 27 - inset_x, y_back, y_front, z, z, r=4.5, col=col, wall=2.2)

    vol.set_layer(TAG_CHASSIS)
    vol.paint_rrect(8.5, 24.5, 12, 18, 20, 25, r=3.0, col=cushion_dark)

    # 4. CHASSIS: 대각선 핸들 프레임 파이프 & 원형 힌지 & 아치형 핸들바
    vol.set_layer(TAG_CHASSIS)
    for sx in [5.0, 28.0]:
        vol.paint_tube((sx, 20, 8.0), (sx, 12, 18.5), 1.1, frame_dark, material=MAT_SATIN)
        vol.paint_tube((sx, 12, 18.5), (sx, 4.5, 29.5), 1.1, frame_dark, material=MAT_SATIN)
        vol.paint_cyl_x(20.0, 8.0, 2.0, sx - 0.6, sx + 0.6, frame_mid, material=MAT_CHROME)
        vol.paint_cyl_x(12.0, 18.5, 2.1, sx - 0.6, sx + 0.6, frame_mid, material=MAT_CHROME)

    vol.paint_tube((5.0, 4.5, 29.5), (8.5, 2.5, 31.5), 1.2, grip_col)
    vol.paint_tube((8.5, 2.5, 31.5), (24.5, 2.5, 31.5), 1.3, grip_col)
    vol.paint_tube((24.5, 2.5, 31.5), (28.0, 4.5, 29.5), 1.2, grip_col)


# ---------------------------------------------------------------------------
# 공통 캐릭터 헬퍼 (정규화된 몸통·앞발·스카프·눈·귀·꼬리 빌더)
# ---------------------------------------------------------------------------

def add_paws_on_rim(vol: TaggedStrollerVolume, left_col, right_col=None, toe_col=None):
    if right_col is None:
        right_col = left_col
    for (px0, px1), pcol in [((9.5, 14.0), left_col), ((19.0, 23.5), right_col)]:
        vol.paint_rrect(px0, px1, 33.0, 37.5, 18.5, 21.0, r=2.0, col=pcol)
        if toe_col is not None:
            vol.paint_voxel((px0 + px1) * 0.5, 37.5, 19.0, toe_col)


def add_bandana_scarf(vol: TaggedStrollerVolume, main_col, shadow_col, side: int = -1, front_bib: bool = True):
    """목 둘레 스카프 + 앞 삼각 자락 + 바람에 뒤로 날리는 리본 두 가닥 (side=-1 왼쪽, +1 오른쪽)."""
    vol.paint_rrect(9.5, 23.5, 20.0, 33.0, 20, 22, r=4.5, col=main_col)
    if front_bib:
        vol.paint_rrect(13.2, 19.8, 31.2, 34.6, 19, 21, r=2.0, col=main_col)
        vol.paint_rrect(14.8, 18.2, 32.0, 35.0, 18, 19, r=1.5, col=shadow_col)
    sx = 10.0 if side < 0 else 23.0
    tx1 = 6.2 if side < 0 else 26.8
    tx2 = 6.8 if side < 0 else 26.2
    vol.paint_tube((sx, 21, 22), (tx1, 15.0, 24.5), 1.2, main_col)
    vol.paint_tube((sx, 20, 21), (tx2, 13.5, 21.5), 1.1, shadow_col)


def add_dog_eyes_and_nose(vol: TaggedStrollerVolume, nose_col=(28, 24, 28), eye_col=(28, 24, 28), happy_tongue=True):
    if happy_tongue:
        vol.paint_box(14.8, 18.2, 33.8, 35.6, 22.8, 24.6, (128, 40, 48))
        vol.paint_box(15.2, 17.8, 34.5, 36.2, 22.2, 23.9, (255, 107, 124))
    vol.paint_box(15.4, 17.6, 35.2, 36.3, 25.8, 26.9, nose_col)
    for ex in [13.0, 20.0]:
        vol.paint_box(ex - 0.6, ex + 0.6, 32.8, 33.9, 27.2, 28.9, eye_col)
        vol.paint_voxel(ex - 0.3, 33.9, 28.9, (255, 255, 255))


def add_cat_eyes_and_nose(
    vol: TaggedStrollerVolume,
    left_iris,
    right_iris=None,
    nose_col=(246, 152, 168),
    pupil_col=(24, 26, 32),
):
    if right_iris is None:
        right_iris = left_iris
    vol.paint_box(15.6, 17.4, 34.0, 35.1, 25.5, 26.5, nose_col)
    for ex, iris in [(13.0, left_iris), (20.0, right_iris)]:
        vol.paint_box(ex - 0.8, ex + 0.8, 32.6, 33.9, 27.0, 28.9, iris)
        vol.paint_box(ex - 0.3, ex + 0.3, 33.2, 34.0, 27.2, 28.6, pupil_col)
        vol.paint_voxel(ex - 0.5, 33.9, 28.9, (255, 255, 255))


def add_cat_ears(vol: TaggedStrollerVolume, left_col, right_col=None, inner_col=(246, 152, 168)):
    if right_col is None:
        right_col = left_col
    for side, cx, col in [(-1, 11.5, left_col), (1, 21.5, right_col)]:
        for dz in range(0, 7):
            z = 30 + dz
            t = dz / 6.0
            rx = max(0.8, 2.7 * (1.0 - t * 0.78))
            ry = max(0.8, 2.2 * (1.0 - t * 0.72))
            ecx = cx + side * dz * 0.15
            ecy = 27.0
            vol.paint_rrect(ecx - rx, ecx + rx, ecy - ry, ecy + ry, z, z, r=0.8, col=col)
            if dz < 5:
                vol.paint_rrect(ecx - rx * 0.5, ecx + rx * 0.5, ecy + 0.4, ecy + ry * 0.9, z, z, r=0.5, col=inner_col)


def add_cat_tail(vol: TaggedStrollerVolume, base_col, tip_col=None, side: int = 1):
    """귀 실루엣과 겹치지 않도록 바구니 뒤쪽 옆으로 귀엽게 말려 나오는 고양이 꼬리."""
    if tip_col is None:
        tip_col = base_col
    tx0 = 16.5 + side * 2.0
    tx1 = 16.5 + side * 6.2
    tx2 = 16.5 + side * 8.2
    tx3 = 16.5 + side * 7.4
    vol.paint_tube((tx0, 17.5, 16.5), (tx1, 14.5, 21.5), 1.2, base_col)
    vol.paint_tube((tx1, 14.5, 21.5), (tx2, 15.0, 25.5), 1.2, base_col)
    vol.paint_tube((tx2, 15.0, 25.5), (tx3, 16.0, 27.5), 1.1, tip_col)


# ---------------------------------------------------------------------------
# 주인공 4인방 스컬프터 (밍키 · 몽실 · 소풍이 · 루피)
# ---------------------------------------------------------------------------

def rider_minky(vol: TaggedStrollerVolume):
    """주인공 1. 밍키 (강아지): 복슬한 크림 코트 + 왼쪽 살구베이지 처진 귀 & 오른쪽 쫑긋 접힌 크림 귀 + 다정한 미소."""
    cream = (250, 239, 218)
    cream_hi = (255, 249, 236)
    cream_sh = (224, 204, 176)
    apricot_ear = (222, 174, 122)
    apricot_dark = (192, 140, 92)
    inner_pink = (224, 144, 138)

    # 복슬한 몸통 & 앞가슴 털뭉치
    vol.paint_rrect(10.0, 23.0, 18.2, 31.2, 13, 22, r=5.0, col=cream)
    vol.paint_tuft(16.5, 31.0, 19.8, rx=5.2, ry=3.0, rz=2.6, col_main=cream_hi, col_hi=cream_hi, col_sh=cream_sh, seed=31, jitter=0.16)
    add_paws_on_rim(vol, cream_hi, toe_col=(206, 176, 144))

    # 복슬복슬한 말티푸 머리 & 정수리 컬 볼륨 (눈 위를 가리지 않도록 cy=25.8 배치)
    vol.paint_tuft(16.5, 25.8, 28.2, rx=7.2, ry=5.4, rz=5.6, col_main=cream, col_hi=cream_hi, col_sh=cream_sh, seed=37, jitter=0.18)
    vol.paint_rrect(9.8, 23.2, 21.6, 33.6, 22.2, 32.4, r=5.8, col=cream, taper_top=2.1, taper_bottom=1.2)
    vol.paint_tuft(16.2, 26.8, 32.4, rx=4.6, ry=3.5, rz=2.1, col_main=cream_hi, col_hi=cream_hi, col_sh=cream_sh, seed=41, jitter=0.16)

    # 시그니처 1: 화면 왼쪽(x < 16.5) 살구·베이지 브라운 복슬 처진 귀!
    vol.paint_rrect(6.4, 10.2, 23.6, 30.8, 23.8, 31.6, r=1.9, col=apricot_ear, taper_top=1.0, taper_bottom=1.0)
    vol.paint_tuft(8.0, 27.0, 27.4, rx=2.3, ry=3.3, rz=3.8, col_main=apricot_ear, col_hi=cream, col_sh=apricot_dark, seed=43, jitter=0.16)

    # 시그니처 2: 화면 오른쪽(x > 16.5) 위로 쫑긋 들려 끝이 귀엽게 접힌 크림 귀 + 속귀 포인트!
    for dz in range(0, 6):
        z = 31 + dz
        ecx = 21.2 + dz * 0.42
        vol.paint_rrect(ecx - 2.2, ecx + 2.2, 25.0, 29.8, z, z, r=1.3, col=cream_hi if dz >= 3 else cream)
        if 1 <= dz <= 4:
            vol.paint_rrect(ecx - 1.2, ecx + 1.0, 28.2, 30.2, z, z, r=0.7, col=inner_pink)
    vol.paint_rrect(23.2, 26.4, 25.4, 29.6, 32.5, 35.2, r=1.4, col=cream_hi)

    # 앙증맞고 동그란 크림 주둥이 + 초롱한 눈망울 + 다문 미소 (얼굴 맨 앞 레이어로 선명하게 마감)
    vol.paint_rrect(12.8, 20.2, 31.6, 35.8, 23.0, 27.2, r=2.7, col=cream_hi)
    vol.paint_box(15.2, 17.8, 35.1, 35.9, 23.8, 24.4, (96, 66, 56))
    vol.paint_box(15.4, 17.6, 35.2, 36.3, 25.8, 26.9, (28, 20, 20))
    for ex in [13.0, 20.0]:
        vol.paint_box(ex - 0.7, ex + 0.7, 32.8, 34.1, 27.1, 29.0, (32, 20, 18))
        vol.paint_voxel(ex - 0.4, 34.1, 29.0, (255, 255, 255))

    # 폭신하게 말려 올라간 크림 꼬리
    vol.paint_tuft(18.2, 15.8, 23.2, rx=2.8, ry=2.8, rz=3.2, col_main=cream, col_hi=cream_hi, col_sh=cream_sh, seed=47, jitter=0.18)


def rider_mongsil(vol: TaggedStrollerVolume):
    """주인공 2. 몽실 (강아지): 순백색 복슬 코트 + 양옆 대칭 하얀 처진 귀 + 핑크 혀 활짝 웃는 표정."""
    white = (250, 251, 254)
    white_hi = (255, 255, 255)
    white_sh = (214, 222, 234)
    ear_crease = (182, 190, 204)

    # 순백 몸통 & 폭신한 앞가슴 털
    vol.paint_rrect(10.0, 23.0, 18.2, 31.2, 13, 22, r=5.0, col=white)
    vol.paint_tuft(16.5, 31.0, 19.8, rx=5.4, ry=3.0, rz=2.6, col_main=white_hi, col_hi=white_hi, col_sh=white_sh, seed=53, jitter=0.16)
    add_paws_on_rim(vol, white_hi, toe_col=(204, 212, 224))

    # 동글동글 순백 말티즈/꼬똥 헤드 (눈 위가 시원하게 드러나도록 cy=25.8 배치)
    vol.paint_tuft(16.5, 25.8, 28.0, rx=7.1, ry=5.4, rz=5.6, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=59, jitter=0.16)
    vol.paint_rrect(10.0, 23.0, 21.6, 33.6, 22.2, 32.5, r=5.8, col=white, taper_top=2.2, taper_bottom=1.2)
    vol.paint_tuft(16.5, 26.8, 32.2, rx=4.6, ry=3.5, rz=2.0, col_main=white_hi, col_hi=white_hi, col_sh=white_sh, seed=61, jitter=0.15)

    # 양옆으로 나란히 폭신하게 내려오는 순백 처진 귀 + 볼과 귀 경계 소프트 음영 라인!
    for px0, px1, tcx, cx_line, sd in [(6.2, 9.8, 7.8, 10.0, 67), (23.2, 26.8, 25.2, 23.0, 71)]:
        vol.paint_rrect(px0, px1, 23.6, 30.8, 23.2, 31.6, r=1.9, col=white_hi, taper_top=1.1, taper_bottom=0.9)
        vol.paint_tuft(tcx, 27.0, 27.0, rx=2.2, ry=3.3, rz=3.8, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=sd, jitter=0.16)
        vol.paint_box(cx_line - 0.3, cx_line + 0.3, 28.5, 32.4, 24.0, 29.8, ear_crease)

    # 통통한 주둥이 + 핑크 혀를 내밀고 활짝 웃는 몽실 시그니처 표정!
    vol.paint_rrect(12.8, 20.2, 31.6, 35.8, 23.0, 27.2, r=2.7, col=white_hi)
    vol.paint_box(14.8, 18.2, 33.8, 35.6, 22.8, 24.6, (128, 40, 48))
    vol.paint_box(15.1, 17.9, 34.5, 36.3, 22.0, 24.0, (255, 107, 126))
    vol.paint_box(15.4, 17.6, 35.2, 36.3, 25.8, 26.9, (26, 22, 26))
    for ex in [13.0, 20.0]:
        vol.paint_box(ex - 0.7, ex + 0.7, 32.8, 34.1, 27.1, 29.0, (26, 22, 26))
        vol.paint_voxel(ex - 0.4, 34.1, 29.0, (255, 255, 255))

    # 복슬한 순백 꼬리
    vol.paint_tuft(15.0, 15.8, 23.2, rx=2.8, ry=2.8, rz=3.2, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=73, jitter=0.18)


def rider_sopung(vol: TaggedStrollerVolume):
    """주인공 3. 소풍이 (고양이): 삼색 고등어 태비(회갈색 줄무늬 + 이마·옆구리 오렌지 패치 + 하얀 가슴) + 호박색 눈 + 줄무늬 꼬리."""
    white = (250, 250, 252)
    tabby_base = (134, 122, 108)
    tabby_dark = (68, 60, 56)
    calico_org = (242, 154, 74)
    amber_eye = (244, 182, 46)

    # 하얀 앞가슴 & 등·옆구리 삼색 태비 패치
    vol.paint_rrect(10.5, 22.5, 18.5, 31.2, 13, 22, r=4.8, col=white)
    vol.paint_rrect(10.2, 16.2, 18.5, 26.8, 14, 21.5, r=3.2, col=tabby_base)
    vol.paint_rrect(16.8, 22.8, 18.5, 26.8, 14, 21.5, r=3.2, col=tabby_base)
    vol.paint_rrect(10.2, 14.4, 23.0, 29.5, 16, 20.8, r=2.2, col=calico_org)
    vol.paint_rrect(18.5, 22.8, 21.5, 28.0, 15, 20.2, r=2.4, col=calico_org)
    for z_st in [16.2, 18.8]:
        vol.paint_box(10.5, 22.5, 19.2, 24.5, z_st, z_st + 0.7, tabby_dark)

    # 복슬한 하얀 앞가슴 & 하얀 앞발(오렌지 손목 포인트)
    vol.paint_rrect(12.2, 20.8, 26.5, 33.0, 15, 21.8, r=3.6, col=white)
    add_paws_on_rim(vol, white, right_col=white, toe_col=(216, 192, 188))
    vol.paint_box(19.2, 22.5, 33.0, 34.6, 19.8, 21.0, calico_org)

    # 머리: 하얀 볼·주둥이 바탕 + 따뜻한 회갈색 고등어 태비 캡 + 이마 중앙~왼쪽 오렌지 불꽃 패치!
    vol.paint_rrect(9.8, 23.2, 21.5, 33.8, 22, 31.6, r=5.8, col=white, taper_top=2.0, taper_bottom=1.2)
    vol.paint_rrect(9.8, 23.2, 21.5, 33.4, 26.8, 31.6, r=5.4, col=tabby_base, taper_top=2.0)
    vol.paint_rrect(9.8, 12.6, 24.5, 32.8, 24.8, 27.5, r=2.0, col=tabby_base)
    vol.paint_rrect(20.4, 23.2, 24.5, 32.8, 24.8, 27.5, r=2.0, col=tabby_base)
    vol.paint_rrect(12.2, 20.8, 29.8, 34.3, 22.2, 26.8, r=3.6, col=white)
    vol.paint_box(15.3, 17.7, 30.5, 34.2, 26.5, 28.2, white)

    # 소풍이 시그니처 이마 오렌지 패치 + 진한 태비 줄무늬!
    vol.paint_rrect(13.4, 17.0, 24.5, 33.6, 28.0, 31.6, r=1.6, col=calico_org)
    for sx in [11.8, 18.2, 20.4]:
        vol.paint_box(sx - 0.35, sx + 0.35, 24.5, 33.5, 28.8, 31.5, tabby_dark)
    for z_st in [25.6, 27.2]:
        vol.paint_box(9.8, 11.2, 26.8, 31.8, z_st, z_st + 0.6, tabby_dark)
        vol.paint_box(21.8, 23.2, 26.8, 31.8, z_st, z_st + 0.6, tabby_dark)

    add_cat_eyes_and_nose(vol, amber_eye, nose_col=(246, 154, 168))
    add_cat_ears(vol, (112, 100, 90), right_col=(112, 100, 90), inner_col=(248, 164, 174))

    # 위로 매끈하게 세운 회갈색+검정 링 줄무늬 꼬리 (분절 튜브로 허공 돌출 없이 조형!)
    tail_pts = [
        (18.5, 17.5, 16.5),
        (20.8, 15.8, 19.2),
        (22.6, 14.8, 22.0),
        (23.8, 15.0, 24.8),
        (24.0, 15.4, 27.2),
        (23.2, 16.0, 29.2),
    ]
    for idx in range(len(tail_pts) - 1):
        seg_col = tabby_dark if idx % 2 == 1 else tabby_base
        vol.paint_tube(tail_pts[idx], tail_pts[idx + 1], 1.25 if idx < 4 else 1.15, seg_col)


def rider_loopy(vol: TaggedStrollerVolume):
    """주인공 4. 루피 (고양이): 크림·살구 치즈태비 코트 + 하얀 가슴·양말 + 오른쪽 눈 윙크 표정!"""
    cream_ginger = (244, 206, 162)
    ginger_stripe = (206, 144, 88)
    white = (252, 248, 242)
    amber_eye = (242, 178, 42)
    wink_dark = (38, 24, 20)

    # 따뜻한 크림살구 태비 몸통 + 하얀 앞가슴 & 양말 앞발
    vol.paint_rrect(10.5, 22.5, 18.5, 31.2, 13, 22, r=4.8, col=cream_ginger)
    for z_st in [15.5, 18.0, 20.2]:
        vol.paint_box(10.5, 22.5, 19.5, 27.5, z_st, z_st + 0.65, ginger_stripe)
    vol.paint_rrect(12.2, 20.8, 26.5, 33.0, 15, 21.8, r=3.6, col=white)
    add_paws_on_rim(vol, white, toe_col=(222, 186, 156))

    # 머리 & 크림화이트 주둥이 + 연한 살구 태비 줄무늬
    vol.paint_rrect(9.8, 23.2, 21.5, 33.8, 22, 31.6, r=5.8, col=cream_ginger, taper_top=2.0, taper_bottom=1.2)
    vol.paint_rrect(11.8, 21.2, 29.8, 34.3, 22.2, 26.8, r=3.8, col=white)
    # 윙크 눈매 주변 밝은 크림 볼살 + 미간 하얀 블레이즈
    vol.paint_rrect(18.0, 22.2, 31.8, 33.8, 26.6, 29.0, r=1.4, col=(250, 232, 204))
    vol.paint_box(15.6, 17.4, 30.2, 34.1, 26.5, 29.2, white)
    for sx in [13.8, 16.5, 19.2]:
        vol.paint_box(sx - 0.35, sx + 0.35, 24.8, 33.5, 29.2, 31.5, ginger_stripe)
    for z_st in [24.8, 26.6]:
        vol.paint_box(9.8, 11.2, 27.0, 31.8, z_st, z_st + 0.6, ginger_stripe)
        vol.paint_box(21.8, 23.2, 27.0, 31.8, z_st, z_st + 0.6, ginger_stripe)

    # 핑크 코 + 왼쪽 눈(x=13.0)은 초롱한 호박색 오픈, 오른쪽 눈(x=20.0)은 시그니처 윙크!
    vol.paint_box(15.6, 17.4, 34.0, 35.1, 25.5, 26.5, (246, 154, 168))
    vol.paint_box(13.0 - 0.8, 13.0 + 0.8, 32.6, 34.0, 27.0, 28.9, amber_eye)
    vol.paint_box(13.0 - 0.3, 13.0 + 0.3, 33.3, 34.1, 27.2, 28.6, (24, 26, 32))
    vol.paint_voxel(12.5, 34.0, 28.9, (255, 255, 255))
    # 오른쪽 눈 (선명한 윙크 눈매!)
    vol.paint_box(18.6, 21.4, 32.8, 34.1, 27.6, 28.3, wink_dark)
    vol.paint_voxel(21.5, 33.5, 28.3, wink_dark)

    add_cat_ears(vol, cream_ginger, inner_col=(248, 164, 174))

    # 위로 매끈하게 세운 크림+진저 링 줄무늬 꼬리 (분절 튜브 조형!)
    tail_pts = [
        (14.5, 17.5, 16.5),
        (12.2, 15.8, 19.2),
        (10.4, 14.8, 22.0),
        (9.2, 15.0, 24.8),
        (9.0, 15.4, 27.2),
        (9.8, 16.0, 29.2),
    ]
    for idx in range(len(tail_pts) - 1):
        seg_col = ginger_stripe if idx % 2 == 1 else cream_ginger
        vol.paint_tube(tail_pts[idx], tail_pts[idx + 1], 1.25 if idx < 4 else 1.15, seg_col)


# ---------------------------------------------------------------------------
# 일반 12종 개별 캐릭터 스컬프터
# ---------------------------------------------------------------------------

def rider_corgi(vol: TaggedStrollerVolume):
    """1. 웰시코기: 오렌지·크림 코트 + 큰 코기 귀 + 노란 스카프."""
    orange = (236, 122, 38)
    orange_dark = (202, 92, 24)
    cream = (255, 241, 214)
    vol.paint_rrect(10, 23, 18, 31, 13, 22, r=5.0, col=orange)
    vol.paint_rrect(11.5, 21.5, 26, 32.5, 15, 22, r=4.0, col=cream)
    add_bandana_scarf(vol, (255, 208, 24), (224, 158, 14), side=-1)
    add_paws_on_rim(vol, cream, toe_col=(214, 178, 136))

    vol.paint_rrect(9.5, 23.5, 21, 33.5, 22, 32, r=5.8, col=orange, taper_top=2.2, taper_bottom=1.2)
    vol.paint_rrect(9.5, 23.5, 26.0, 33.8, 22, 26.8, r=5.0, col=cream, taper_bottom=1.0)
    vol.paint_box(15.5, 17.5, 24.5, 33.6, 26, 31.8, cream)
    vol.paint_rrect(13.2, 19.8, 31.5, 35.8, 23.0, 27.0, r=2.6, col=cream)
    add_dog_eyes_and_nose(vol, happy_tongue=True)

    # 큰 웰시코기 귀 (z=30..38)
    for side, cx in [(-1, 11.2), (1, 21.8)]:
        for dz in range(0, 9):
            z = 30 + dz
            t = dz / 8.0
            rx = max(1.1, 3.0 * (1.0 - t * 0.68))
            ry = max(1.1, 2.4 * (1.0 - t * 0.55))
            ecx = cx + side * dz * 0.18
            ecy = 26.5 - dz * 0.12
            vol.paint_rrect(ecx - rx, ecx + rx, ecy - ry, ecy + ry, z, z, r=1.5, col=orange if dz < 7 else orange_dark)
            if dz < 6:
                vol.paint_rrect(ecx - rx * 0.55, ecx + rx * 0.55, ecy + 0.5, ecy + ry * 0.95, z, z, r=1.0, col=(247, 142, 160))


def rider_tuxedo_cat(vol: TaggedStrollerVolume):
    """2. 턱시도냥: 차콜블랙 + 하얀 마스크·양말 + 에메랄드 눈 + 코랄 리본."""
    coat = (50, 54, 68)
    white = (248, 250, 255)
    vol.paint_rrect(10.5, 22.5, 18.5, 31, 13, 22, r=4.8, col=coat)
    vol.paint_rrect(12.5, 20.5, 26.5, 32.5, 15, 22, r=3.5, col=white)
    add_bandana_scarf(vol, (238, 78, 92), (192, 48, 64), side=1, front_bib=True)
    add_paws_on_rim(vol, white, toe_col=(210, 216, 228))

    vol.paint_rrect(9.8, 23.2, 21.5, 33.8, 22, 31.5, r=5.8, col=coat, taper_top=2.0, taper_bottom=1.2)
    vol.paint_rrect(11.5, 21.5, 28.8, 34.2, 22, 26.8, r=4.0, col=white)
    vol.paint_box(15.5, 17.5, 30.0, 34.2, 26.5, 28.2, white)
    add_cat_eyes_and_nose(vol, (82, 206, 130))
    add_cat_ears(vol, coat)
    add_cat_tail(vol, coat, white, side=1)


def rider_shiba(vol: TaggedStrollerVolume):
    """3. 시바견: 적시바 코트 + 크림 볼살 + 마로 눈썹 + 도넛 말린 꼬리 + 당초 초록 스카프."""
    red_coat = (216, 108, 40)
    cream = (252, 236, 206)
    vol.paint_rrect(10, 23, 18, 31, 13, 22, r=5.0, col=red_coat)
    vol.paint_rrect(12, 21, 26, 32.5, 15, 22, r=3.8, col=cream)
    add_bandana_scarf(vol, (42, 146, 108), (26, 104, 76), side=-1)
    add_paws_on_rim(vol, cream, toe_col=(206, 172, 132))

    vol.paint_rrect(9.6, 23.4, 21.2, 33.6, 22, 31.8, r=5.8, col=red_coat, taper_top=2.1, taper_bottom=1.2)
    vol.paint_rrect(10.0, 23.0, 27.0, 34.0, 22, 26.8, r=4.8, col=cream, taper_bottom=1.0)
    vol.paint_rrect(13.4, 19.6, 31.5, 35.8, 23.2, 27.0, r=2.5, col=cream)
    # 시바견 시그니처 하얀 마로 눈썹 두 점!
    vol.paint_box(12.5, 13.8, 32.6, 33.8, 29.5, 30.5, cream)
    vol.paint_box(19.2, 20.5, 32.6, 33.8, 29.5, 30.5, cream)
    add_dog_eyes_and_nose(vol, happy_tongue=True)

    # 단정한 삼각 시바 귀
    for side, cx in [(-1, 11.4), (1, 21.6)]:
        for dz in range(0, 7):
            z = 30 + dz
            t = dz / 6.0
            rx = max(0.9, 2.7 * (1.0 - t * 0.75))
            ry = max(0.9, 2.3 * (1.0 - t * 0.68))
            ecx = cx + side * dz * 0.14
            vol.paint_rrect(ecx - rx, ecx + rx, 26.5 - ry, 26.5 + ry, z, z, r=1.0, col=red_coat)
            if dz < 5:
                vol.paint_rrect(ecx - rx * 0.5, ecx + rx * 0.5, 26.8, 26.5 + ry * 0.9, z, z, r=0.6, col=cream)

    # 동그랗게 말린 시바 도넛 꼬리
    vol.paint_tube((16.5, 18.5, 17), (19.5, 14.5, 24), 1.5, red_coat)
    vol.paint_tube((19.5, 14.5, 24), (17.5, 16.5, 27.5), 1.4, cream)


def rider_calico_cat(vol: TaggedStrollerVolume):
    """4. 삼색냥: 순백 바탕 + 오렌지 & 다크브라운 비대칭 얼룩 + 호박색 눈 + 노란 방울 스카프."""
    white = (250, 250, 252)
    patch_org = (234, 126, 40)
    patch_brn = (76, 54, 46)
    vol.paint_rrect(10.5, 22.5, 18.5, 31, 13, 22, r=4.8, col=white)
    # 등 얼룩 패치
    vol.paint_rrect(10.5, 16.0, 18.5, 25.5, 16, 21, r=3.0, col=patch_org)
    vol.paint_rrect(17.5, 22.5, 19.0, 26.0, 15, 20, r=3.0, col=patch_brn)

    add_bandana_scarf(vol, (248, 198, 38), (212, 156, 18), side=-1, front_bib=False)
    # 앞쪽 금색 방울!
    vol.paint_rrect(15.3, 17.7, 32.2, 34.6, 19.5, 21.8, r=1.1, col=(255, 215, 50), material=MAT_CHROME)
    add_paws_on_rim(vol, white, right_col=patch_org, toe_col=(218, 186, 176))

    vol.paint_rrect(9.8, 23.2, 21.5, 33.8, 22, 31.5, r=5.8, col=white, taper_top=2.0, taper_bottom=1.2)
    # 비대칭 이마 얼룩 (왼쪽 오렌지, 오른쪽 브라운)
    vol.paint_rrect(9.8, 15.8, 22.0, 33.2, 27.5, 31.5, r=3.5, col=patch_org, taper_top=1.5)
    vol.paint_rrect(17.8, 23.2, 22.0, 32.8, 27.8, 31.5, r=3.5, col=patch_brn, taper_top=1.5)
    add_cat_eyes_and_nose(vol, (240, 168, 44))
    add_cat_ears(vol, patch_org, right_col=patch_brn)
    add_cat_tail(vol, patch_org, patch_brn, side=1)


def rider_golden(vol: TaggedStrollerVolume):
    """5. 골든 리트리버: 따뜻한 황금 코트 + 양옆 처진 귀(Floppy ears) + 하늘색 스카프."""
    gold = (232, 172, 68)
    gold_ear = (204, 140, 44)
    gold_light = (252, 228, 178)
    vol.paint_rrect(10, 23, 18, 31, 13, 22, r=5.0, col=gold)
    vol.paint_rrect(11.5, 21.5, 26, 32.5, 15, 22, r=4.0, col=gold_light)
    add_bandana_scarf(vol, (74, 168, 250), (44, 126, 208), side=-1)
    add_paws_on_rim(vol, gold_light, toe_col=(198, 152, 92))

    vol.paint_rrect(9.8, 23.2, 21.2, 33.6, 22, 32.2, r=5.8, col=gold, taper_top=2.4, taper_bottom=1.2)
    vol.paint_rrect(12.8, 20.2, 31.2, 36.0, 23.0, 27.4, r=2.8, col=gold_light)
    add_dog_eyes_and_nose(vol, happy_tongue=True)

    # 양옆으로 폭신하게 내려오는 처진 귀 (Floppy Ears! z=23..31)
    for px0, px1 in [(7.2, 10.2), (22.8, 25.8)]:
        vol.paint_rrect(px0, px1, 23.5, 30.5, 23.0, 31.2, r=1.8, col=gold_ear, taper_top=1.2, taper_bottom=1.2)

    # 복슬한 골든 꼬리
    vol.paint_tube((16.5, 18.5, 16), (13.0, 14.5, 24.5), 1.5, gold)


def rider_cheese_cat(vol: TaggedStrollerVolume):
    """6. 치즈냥: 밝은 오렌지 코트 + 짙은 태비 줄무늬 + 크림 볼 + 민트 스카프."""
    ginger = (244, 144, 46)
    stripe = (196, 86, 22)
    cream = (255, 242, 216)
    vol.paint_rrect(10.5, 22.5, 18.5, 31, 13, 22, r=4.8, col=ginger)
    vol.paint_rrect(12.5, 20.5, 26.5, 32.5, 15, 22, r=3.5, col=cream)
    add_bandana_scarf(vol, (46, 196, 182), (28, 148, 138), side=1)
    add_paws_on_rim(vol, cream, toe_col=(214, 174, 132))

    vol.paint_rrect(9.8, 23.2, 21.5, 33.8, 22, 31.5, r=5.8, col=ginger, taper_top=2.0, taper_bottom=1.2)
    vol.paint_rrect(11.8, 21.2, 29.5, 34.2, 22, 26.5, r=3.8, col=cream)
    # 치즈냥 이마 태비 줄무늬 3줄 & 볼 줄무늬
    for sx in [14.5, 16.5, 18.5]:
        vol.paint_box(sx - 0.3, sx + 0.3, 25.0, 33.6, 29.0, 31.5, stripe)
    for z_st in [24.5, 26.5]:
        vol.paint_box(9.6, 11.0, 27.0, 31.5, z_st, z_st + 0.6, stripe)
        vol.paint_box(22.0, 23.4, 27.0, 31.5, z_st, z_st + 0.6, stripe)

    add_cat_eyes_and_nose(vol, (156, 214, 68))
    add_cat_ears(vol, ginger)
    add_cat_tail(vol, ginger, cream, side=-1)


def rider_bichon(vol: TaggedStrollerVolume):
    """7. 비숑 프리제: 몽글몽글 구름 아프로 헤드(foliage_tuft) + 라벤더 핑크 리본."""
    white = (250, 252, 255)
    white_hi = (255, 255, 255)
    white_sh = (214, 224, 238)
    vol.paint_rrect(10.2, 22.8, 18.5, 31, 13, 22, r=5.0, col=white)
    add_bandana_scarf(vol, (240, 120, 184), (196, 82, 144), side=1)
    add_paws_on_rim(vol, white, toe_col=(202, 210, 224))

    # 구름처럼 폭신한 둥근 비숑 헤드 & 양옆 볼륨 귀 (얼굴 정면 y>33.2를 가리지 않도록 배치)
    vol.paint_tuft(16.5, 26.2, 28.5, rx=8.2, ry=6.5, rz=6.6, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=7, jitter=0.22)
    vol.paint_rrect(10.0, 23.0, 21.8, 33.6, 22.5, 33.2, r=6.2, col=white, taper_top=2.4, taper_bottom=1.4)
    # 양옆 복슬 귀 볼륨
    vol.paint_tuft(9.2, 26.8, 27.2, rx=3.0, ry=3.4, rz=4.0, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=11, jitter=0.2)
    vol.paint_tuft(23.8, 26.8, 27.2, rx=3.0, ry=3.4, rz=4.0, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=13, jitter=0.2)

    vol.paint_rrect(13.2, 19.8, 31.8, 35.6, 23.2, 27.0, r=2.5, col=white)
    add_dog_eyes_and_nose(vol, happy_tongue=True)
    # 솜사탕 폼폼 꼬리
    vol.paint_tuft(16.5, 16.0, 23.5, rx=3.0, ry=3.0, rz=3.0, col_main=white, col_hi=white_hi, col_sh=white_sh, seed=19, jitter=0.2)


def rider_siamese_cat(vol: TaggedStrollerVolume):
    """8. 샴 고양이: 웜 아이보리 코트 + 초콜릿 포인트(얼굴·귀·앞발·꼬리) + 사파이어 블루 눈."""
    ivory = (246, 234, 212)
    seal = (74, 52, 44)
    vol.paint_rrect(10.5, 22.5, 18.5, 31, 13, 22, r=4.8, col=ivory)
    add_bandana_scarf(vol, (68, 102, 236), (42, 68, 184), side=-1, front_bib=False)
    # 골드 벨 포인트
    vol.paint_rrect(15.4, 17.6, 32.2, 34.4, 19.6, 21.6, r=1.0, col=(255, 214, 64), material=MAT_CHROME)
    # 초콜릿 포인트 앞발!
    add_paws_on_rim(vol, seal, toe_col=(48, 34, 28))

    vol.paint_rrect(10.0, 23.0, 21.5, 33.8, 22, 31.5, r=5.6, col=ivory, taper_top=2.0, taper_bottom=1.2)
    # 샴 고양이 시그니처 초콜릿 얼굴 중앙 마스크!
    vol.paint_rrect(12.2, 20.8, 30.2, 34.2, 23.0, 29.2, r=3.6, col=seal)
    add_cat_eyes_and_nose(vol, (58, 142, 255), nose_col=(42, 28, 26))
    add_cat_ears(vol, seal, inner_col=(124, 88, 82))
    add_cat_tail(vol, seal, seal, side=1)


def rider_husky(vol: TaggedStrollerVolume):
    """9. 시베리안 허스키: 슬레이트 그레이 코트 + 스노우 화이트 마스크 + 아이스 블루 눈 + 레드 스카프."""
    slate = (66, 76, 94)
    snow = (246, 250, 255)
    vol.paint_rrect(10, 23, 18, 31, 13, 22, r=5.0, col=slate)
    vol.paint_rrect(11.8, 21.2, 26, 32.5, 15, 22, r=3.8, col=snow)
    add_bandana_scarf(vol, (232, 58, 72), (182, 34, 48), side=-1)
    add_paws_on_rim(vol, snow, toe_col=(196, 206, 220))

    vol.paint_rrect(9.6, 23.4, 21.2, 33.6, 22, 32, r=5.8, col=slate, taper_top=2.1, taper_bottom=1.2)
    # 허스키 화이트 얼굴 마스크 & 선명한 다크 아이라인 + 아이스블루 눈
    vol.paint_rrect(10.2, 22.8, 27.5, 33.8, 22, 27.0, r=4.6, col=snow, taper_bottom=1.0)
    vol.paint_box(12.2, 14.2, 31.2, 33.5, 29.2, 30.4, snow)
    vol.paint_box(18.8, 20.8, 31.2, 33.5, 29.2, 30.4, snow)
    vol.paint_rrect(13.2, 19.8, 31.5, 35.8, 23.0, 27.0, r=2.6, col=snow)
    add_dog_eyes_and_nose(vol, eye_col=(36, 138, 236), happy_tongue=True)
    for ex in [13.0, 20.0]:
        vol.paint_box(ex - 0.7, ex + 0.7, 32.7, 33.8, 28.8, 29.2, (30, 36, 48))

    # 쫑긋한 허스키 삼각 귀
    for side, cx in [(-1, 11.4), (1, 21.6)]:
        for dz in range(0, 8):
            z = 30 + dz
            t = dz / 7.0
            rx = max(0.9, 2.7 * (1.0 - t * 0.75))
            ry = max(0.9, 2.2 * (1.0 - t * 0.68))
            ecx = cx + side * dz * 0.12
            vol.paint_rrect(ecx - rx, ecx + rx, 26.5 - ry, 26.5 + ry, z, z, r=1.0, col=slate)
            if dz < 6:
                vol.paint_rrect(ecx - rx * 0.5, ecx + rx * 0.5, 26.8, 26.5 + ry * 0.9, z, z, r=0.6, col=snow)

    vol.paint_tube((16.5, 18.5, 16), (20.5, 14.0, 25.0), 1.5, slate)
    vol.paint_tube((20.5, 14.0, 25.0), (21.5, 14.5, 29.0), 1.4, snow)


def rider_russian_blue(vol: TaggedStrollerVolume):
    """10. 러시안 블루: 은청회색 코트 + 통통한 볼살 + 에메랄드 눈 + 라벤더 스카프."""
    blue_grey = (118, 138, 164)
    silver = (154, 174, 198)
    vol.paint_rrect(10.5, 22.5, 18.5, 31, 13, 22, r=4.8, col=blue_grey)
    add_bandana_scarf(vol, (158, 108, 250), (116, 72, 204), side=1)
    add_paws_on_rim(vol, silver, toe_col=(96, 114, 138))

    vol.paint_rrect(9.6, 23.4, 21.5, 33.8, 22, 31.5, r=6.0, col=blue_grey, taper_top=2.0, taper_bottom=1.2)
    vol.paint_rrect(12.0, 21.0, 30.2, 34.4, 23.0, 26.6, r=3.4, col=silver)
    add_cat_eyes_and_nose(vol, (68, 216, 126), nose_col=(92, 104, 124))
    add_cat_ears(vol, blue_grey, inner_col=(204, 156, 178))
    add_cat_tail(vol, blue_grey, silver, side=-1)


def rider_pug(vol: TaggedStrollerVolume):
    """11. 퍼그: 살구 베이지 폰 코트 + 까만 주둥이 마스크 & 앞으로 접힌 까만 귀 + 에메랄드 보타이."""
    fawn = (224, 186, 140)
    mask = (44, 40, 48)
    vol.paint_rrect(10, 23, 18, 31, 13, 22, r=5.2, col=fawn)
    add_bandana_scarf(vol, (44, 182, 116), (28, 136, 84), side=1, front_bib=True)
    add_paws_on_rim(vol, fawn, toe_col=mask)

    vol.paint_rrect(9.6, 23.4, 21.5, 33.8, 22, 31.5, r=6.0, col=fawn, taper_top=2.2, taper_bottom=1.2)
    # 퍼그 까만 납작 주둥이 마스크!
    vol.paint_rrect(12.2, 20.8, 31.0, 35.0, 22.8, 27.6, r=3.2, col=mask)
    # 핑크 혀 살짝!
    vol.paint_box(15.4, 17.6, 34.2, 35.4, 22.5, 23.8, (255, 114, 132))
    # 동글동글 초롱한 큰 눈
    for ex in [12.6, 20.4]:
        vol.paint_box(ex - 0.8, ex + 0.8, 32.5, 33.9, 27.0, 29.0, (24, 20, 24))
        vol.paint_voxel(ex - 0.4, 33.9, 29.0, (255, 255, 255))

    # 앞으로 살짝 접힌 까만 퍼그 귀 (z=26..31)
    for px0, px1 in [(7.8, 10.6), (22.4, 25.2)]:
        vol.paint_rrect(px0, px1, 25.0, 31.2, 26.0, 31.2, r=1.6, col=mask, taper_bottom=1.0)

    # 동글 말린 돼지꼬리
    vol.paint_tube((16.5, 18.5, 17), (16.5, 15.0, 22.5), 1.2, fawn)


def rider_scottish_fold(vol: TaggedStrollerVolume):
    """12. 스코티시 폴드: 스노우 크림화이트 코트 + 납작 접힌 귀(Fold) + 오드아이(블루·골드) + 로즈 스카프."""
    snow_cream = (248, 244, 236)
    ear_beige = (218, 206, 190)
    vol.paint_rrect(10.5, 22.5, 18.5, 31, 13, 22, r=4.8, col=snow_cream)
    add_bandana_scarf(vol, (255, 122, 162), (214, 82, 124), side=-1)
    add_paws_on_rim(vol, snow_cream, toe_col=(224, 184, 188))

    # 동글동글 만두 같은 스코티시 폴드 머리!
    vol.paint_rrect(9.5, 23.5, 21.5, 34.0, 22, 31.8, r=6.2, col=snow_cream, taper_top=2.4, taper_bottom=1.2)
    # 옆으로 앙증맞게 접힌 폴드 귀 (위로 솟지 않고 머리 양옆 상단에 착 붙음!)
    for px0, px1 in [(8.4, 11.4), (21.6, 24.6)]:
        vol.paint_rrect(px0, px1, 25.5, 30.5, 28.5, 31.2, r=1.4, col=ear_beige)

    # 매력적인 오드아이 (왼쪽 하늘색, 오른쪽 호박색!)
    add_cat_eyes_and_nose(vol, left_iris=(76, 201, 240), right_iris=(244, 182, 62))
    add_cat_tail(vol, snow_cream, ear_beige, side=1)


BREED_BUILDERS = [
    ("minky", "밍키", "dog", "#27b0a2", rider_minky),
    ("mongsil", "몽실", "dog", "#ef767a", rider_mongsil),
    ("sopung", "소풍이", "cat", "#4f8fcb", rider_sopung),
    ("loopy", "루피", "cat", "#8e7cc3", rider_loopy),
    ("corgi", "웰시코기", "dog", "#e76f51", rider_corgi),
    ("tuxedoCat", "턱시도냥", "cat", "#f4845f", rider_tuxedo_cat),
    ("shiba", "시바견", "dog", "#e09f3e", rider_shiba),
    ("calicoCat", "삼색냥", "cat", "#f2b830", rider_calico_cat),
    ("golden", "골든리트리버", "dog", "#4ea8de", rider_golden),
    ("cheeseCat", "치즈냥", "cat", "#56b37f", rider_cheese_cat),
    ("bichon", "비숑프리제", "dog", "#b56576", rider_bichon),
    ("siameseCat", "샴고양이", "cat", "#5c7cfa", rider_siamese_cat),
    ("husky", "허스키", "dog", "#38a3a5", rider_husky),
    ("russianBlue", "러시안블루", "cat", "#d972a6", rider_russian_blue),
    ("pug", "퍼그", "dog", "#43aa8b", rider_pug),
    ("scottishFold", "스코티시폴드", "cat", "#7bc950", rider_scottish_fold),
]


def save_layer_strip(vol: TaggedStrollerVolume, tag_id: int, out_path: Path):
    """고정 규격 (VOL_W * VOL_H, VOL_L) RGBA 가로 슬라이스 스트립 저장."""
    rgba = np.zeros((vol.H, vol.L, vol.W, 4), dtype=np.uint8)
    m = vol.occ & (vol.tag == tag_id)
    rgba[m, :3] = vol.rgb[m]
    rgba[m, 3] = 255
    strip = np.concatenate(list(rgba), axis=1)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(strip).save(out_path, optimize=True)
    return strip


def tint_fabric_strip(fabric_strip: np.ndarray, hex_color: str) -> np.ndarray:
    """런타임 Canvas 틴팅과 동일한 수식으로 패브릭 스트립에 유모차 컬러 적용."""
    h_str = hex_color.lstrip("#")
    cr, cg, cb = int(h_str[0:2], 16), int(h_str[2:4], 16), int(h_str[4:6], 16)
    out = fabric_strip.copy()
    mask = out[..., 3] > 0
    lum = out[mask, 0].astype(np.float32) / 205.0
    out[mask, 0] = np.clip(cr * lum, 0, 255).astype(np.uint8)
    out[mask, 1] = np.clip(cg * lum, 0, 255).astype(np.uint8)
    out[mask, 2] = np.clip(cb * lum, 0, 255).astype(np.uint8)
    return out


def composite_strips(fabric: np.ndarray, chassis: np.ndarray, rider: np.ndarray) -> np.ndarray:
    res = fabric.copy()
    m_ch = chassis[..., 3] > 0
    res[m_ch] = chassis[m_ch]
    m_ri = rider[..., 3] > 0
    res[m_ri] = rider[m_ri]
    return res


def render_preview(strip: np.ndarray, angle_deg: float, squash: float = 0.66, spacing: float = 1.15) -> Image.Image:
    """기준선 검수용 대칭 중심 소프트웨어 스택 렌더러."""
    count = VOL_H
    w = VOL_W
    h = VOL_L
    rad = math.radians(angle_deg)
    cos_a = math.cos(rad)
    sin_a = math.sin(rad)

    bw, bh = 84, 96
    cx_dst = bw * 0.5
    cy_base = bh - 24  # 고정 타이어 접지 기준선!
    cx_src = (w - 1) * 0.5
    cy_src = (h - 1) * 0.5

    out_buf = np.zeros((bh, bw, 4), dtype=np.uint8)
    half_ext = 32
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
    res[ring] = (26, 30, 38, 255)
    res[alpha] = out_buf[alpha]
    return Image.fromarray(res)


def main():
    p = argparse.ArgumentParser(description="Build 16 Paw Rally sprite-stacked stroller assets.")
    p.add_argument(
        "--out",
        type=Path,
        default=ROOT / "src" / "assets" / "strollers",
        help="Output directory for slice strips",
    )
    p.add_argument(
        "--inspect",
        type=Path,
        default=None,
        help="Optional path to save baseline-overlay visual inspection sheet",
    )
    args = p.parse_args()

    out_dir: Path = args.out
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. 순수 개모차 볼륨 생성 -> fabric & chassis 추출
    v_stroller = TaggedStrollerVolume(VOL_W, VOL_L, VOL_H)
    sculpt_stroller(v_stroller)
    v_stroller.bevel_edges(passes=1)
    v_stroller.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.88)

    fabric_strip = save_layer_strip(v_stroller, TAG_FABRIC, out_dir / "stroller_fabric.png")
    chassis_strip = save_layer_strip(v_stroller, TAG_CHASSIS, out_dir / "stroller_chassis.png")

    # 2. 12종 각 반려동물 라이더 볼륨 생성 (개모차와 함께 셰이딩하여 자연스러운 접합 음영 확보)
    composites: list[tuple[str, str, str, np.ndarray]] = []
    for breed_id, ko_name, kind, hex_col, fn in BREED_BUILDERS:
        v_full = TaggedStrollerVolume(VOL_W, VOL_L, VOL_H)
        sculpt_stroller(v_full)
        v_full.set_layer(TAG_RIDER)
        fn(v_full)
        v_full.bevel_edges(passes=1)
        v_full.shade_surface(warm_top=1.12, cool_shadow=0.78, z_ao_min=0.88)
        rider_strip = save_layer_strip(v_full, TAG_RIDER, out_dir / f"{breed_id}.png")

        tinted = tint_fabric_strip(fabric_strip, hex_col)
        comp = composite_strips(tinted, chassis_strip, rider_strip)
        composites.append((breed_id, ko_name, kind, comp))

    print(f"Generated stroller_fabric.png, stroller_chassis.png, and {len(composites)} breed strips in {out_dir}")

    # 3. 기준선 오버레이 육안 검수 시트 생성 (요청 시)
    if args.inspect is not None:
        scale = 3
        col_w, row_h = 310, 310
        cols = 4
        rows = math.ceil(len(composites) / cols)
        sheet = Image.new("RGBA", (col_w * cols, row_h * rows + 50), (242, 248, 249, 255))
        draw = ImageDraw.Draw(sheet)
        draw.text((20, 14), f"PAW RALLY {len(composites)} Breeds Normalization & Baseline Check (-35 deg / 0 deg Front)", fill=(24, 48, 44, 255))

        for idx, (breed_id, ko_name, kind, comp) in enumerate(composites):
            c = idx % cols
            r = idx // cols
            x0 = c * col_w
            y0 = 45 + r * row_h
            draw.rounded_rectangle(
                [x0 + 8, y0 + 8, x0 + col_w - 8, y0 + row_h - 8],
                radius=12,
                fill=(224, 239, 241, 255) if kind == "dog" else (238, 232, 224, 255),
            )

            # 왼쪽: -35° 3/4 대표 각도, 오른쪽: 0° 정면 각도
            im_ang = render_preview(comp, -35.0)
            im_fnt = render_preview(comp, 0.0)

            up_ang = im_ang.resize((im_ang.width * scale, im_ang.height * scale), Image.Resampling.NEAREST)
            up_fnt = im_fnt.resize((im_fnt.width * 2, im_fnt.height * 2), Image.Resampling.NEAREST)

            ax = x0 + 6
            ay = y0 + 24
            fx = x0 + col_w - up_fnt.width - 12
            fy = y0 + 24 + (im_ang.height - 24) * scale - (im_fnt.height - 24) * 2

            sheet.alpha_composite(up_ang, (ax, ay))
            sheet.alpha_composite(up_fnt, (fx, fy))

            # 정규화 기준선 오버레이 (바퀴 바닥선, 난간 앞발선, 수평 중심축)
            ground_y = ay + (im_ang.height - 24 + 10) * scale
            rim_y = ay + int((im_ang.height - 24 - 19 * 1.15) * scale)
            center_x_ang = ax + int(im_ang.width * 0.5 * scale)
            center_x_fnt = fx + int(im_fnt.width * 0.5 * 2)

            draw.line([(x0 + 14, ground_y), (x0 + col_w - 14, ground_y)], fill=(220, 60, 60, 150), width=1)
            draw.line([(x0 + 14, rim_y), (x0 + col_w - 14, rim_y)], fill=(40, 130, 220, 130), width=1)
            draw.line([(center_x_ang, ay + 20), (center_x_ang, ground_y + 6)], fill=(40, 170, 90, 120), width=1)
            draw.line([(center_x_fnt, fy + 14), (center_x_fnt, ground_y + 6)], fill=(40, 170, 90, 120), width=1)

            draw.text((x0 + 18, y0 + 14), f"{idx + 1}. {breed_id} ({kind})", fill=(30, 52, 48, 255))

        args.inspect.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(args.inspect)
        print("Saved inspection sheet:", args.inspect)


if __name__ == "__main__":
    main()
