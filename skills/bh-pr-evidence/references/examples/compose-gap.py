# 예시 (캐러셀 레이아웃 수정 PR, 2026-11-26) — gap-shots.mjs 캡처(빨간 점선 덧그림 포함) 전·후를 위아래로 붙이고 조건·결과 띠를 단다
# 사용: python3 compose-gap.py  (경로·문구는 작업에 맞게 바꿀 것)
from PIL import Image, ImageDraw, ImageFont

D = 'out/gap'  # gap-shots.mjs 의 <outDir>
FONT = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 24, index=6)
PAIRS = [
    (
        'pr-evidence_gap_2banners_autoplay_w1366.png',
        f'{D}/before-autoplay-n2-w1366.png',
        f'{D}/after-autoplay-n2-w1366.png',
        '수정 전 (타겟 커밋) · 배너 2개 · 1366폭 · 자동 롤링 두 번째 전환 290ms 시점 → 오른쪽 295px 빔',
        '수정 후 (PR 커밋) · 같은 시점 → 빈칸 없음',
    ),
    (
        'pr-evidence_gap_3banners_drag_w1366.png',
        f'{D}/before-drag-n3-w1366.png',
        f'{D}/after-drag-n3-w1366.png',
        '수정 전 (타겟 커밋) · 배너 3개 · 1366폭 · 블럭 안에서 화면 끝까지 끄는 중 → 왼쪽 811px 빔',
        '수정 후 (PR 커밋) · 같은 동작 → 빈칸 없음',
    ),
]
for name, before, after, label_before, label_after in PAIRS:
    ib, ia = Image.open(before).convert('RGB'), Image.open(after).convert('RGB')
    W, H = max(ib.width, ia.width), 44
    out = Image.new('RGB', (W, H + ib.height + H + ia.height + 8), 'white')
    d = ImageDraw.Draw(out)
    d.rectangle([0, 0, W, H], fill='#fff1f3')
    d.text((16, 8), label_before, font=FONT, fill='#d1002c')
    out.paste(ib, (0, H))
    y = H + ib.height + 8
    d.rectangle([0, y, W, y + H], fill='#eefaf3')
    d.text((16, y + 8), label_after, font=FONT, fill='#0a7a3d')
    out.paste(ia, (0, y + H))
    out.save(name, optimize=True)
    print(name, out.size)
