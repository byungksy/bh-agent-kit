# 예시 (노출 로그 기준 변경 PR, 2026-11-26) — impression-shots.mjs 결과(JSON + 2배 캡처)를 입력으로 쓴다. 경로는 작업에 맞게 바꿀 것
# PR 본문용 비교 이미지: impression-shots.mjs 결과(JSON + 2배 캡처)로 수정 전/후 두 줄을 그린다
# 배너마다 테두리(초록 실선 = 노출 보냄, 회색 점선 = 안 보냄)와 "번호 · 보이는 너비" 라벨을 붙인다
import json
from PIL import Image, ImageDraw, ImageFont

D = 'out/impression'  # impression-shots.mjs 의 <outDir>
OUT = '../pr-img'
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
f_head = ImageFont.truetype(FONT, 26, index=6)
f_sub = ImageFont.truetype(FONT, 22, index=6)
f_lab = ImageFont.truetype(FONT, 22, index=6)
GREEN, GRAY, RED = '#0a8a43', '#8a8f98', '#d1002c'
SCALE, MARGIN = 2, 190


def dashed_rect(d, box, color, width, dash=10):
    x0, y0, x1, y1 = box
    for x in range(int(x0), int(x1), dash * 2):
        d.line([(x, y0), (min(x + dash, x1), y0)], fill=color, width=width)
        d.line([(x, y1), (min(x + dash, x1), y1)], fill=color, width=width)
    for y in range(int(y0), int(y1), dash * 2):
        d.line([(x0, y), (x0, min(y + dash, y1))], fill=color, width=width)
        d.line([(x1, y), (x1, min(y + dash, y1))], fill=color, width=width)


def row(label, mode, head, sub, head_bg, head_fg):
    data = json.load(open(f'{D}/{label}-{mode}-w390.json'))
    shot = Image.open(f'{D}/{label}-{mode}-w390.png').convert('RGB')
    sent_now = {b['idx'] for b in (data['sentDuringSwipe'] or data['sentAll'])['block'] if not b['clone']}
    W = shot.width + MARGIN * 2
    head_h = 46 + (34 if sub else 0)
    lab_h = 64
    img = Image.new('RGB', (W, head_h + shot.height + lab_h), 'white')
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, head_h], fill=head_bg)
    d.text((16, 10), head, font=f_head, fill=head_fg)
    if sub:
        d.text((16, 48), sub, font=f_sub, fill='#333')
    img.paste(shot, (MARGIN, head_h))
    top, bottom = head_h + 2, head_h + shot.height - 3
    for s in data['segs']:
        x0, x1 = MARGIN + s['x0'] * SCALE + 2, MARGIN + s['x1'] * SCALE - 3
        name = f"{'복제 ' if s['clone'] else ''}#{s['idx']} · {s['pct']}%"
        if s['clone']:
            state, color = '복제 · 제외', GRAY
        elif s['idx'] in sent_now:
            state, color = '노출 보냄', GREEN
        else:
            state, color = '안 보냄', GRAY
        if color == GREEN:
            d.rectangle([x0, top, x1, bottom], outline=color, width=6)
        else:
            dashed_rect(d, (x0, top, x1, bottom), color, 5)
        mid = (top + bottom) // 2
        if s['x0'] <= 1:  # 왼쪽 가장자리: 왼쪽 여백에 라벨
            d.text((MARGIN - 14, mid - 26), name, font=f_lab, fill='#222', anchor='ra')
            d.text((MARGIN - 14, mid + 4), state, font=f_lab, fill=color, anchor='ra')
        elif s['x1'] >= 389:  # 오른쪽 가장자리: 오른쪽 여백에 라벨
            d.text((MARGIN + shot.width + 14, mid - 26), name, font=f_lab, fill='#222')
            d.text((MARGIN + shot.width + 14, mid + 4), state, font=f_lab, fill=color)
        else:
            cx = (x0 + x1) // 2
            d.text((cx, bottom + 8), f'{name}  {state}', font=f_lab, fill=color if color == GREEN else '#555', anchor='ma')
    return img


def stack(rows, name):
    W = max(r.width for r in rows)
    H = sum(r.height for r in rows) + 12 * (len(rows) - 1)
    out = Image.new('RGB', (W, H), 'white')
    y = 0
    for r in rows:
        out.paste(r, (0, y))
        y += r.height + 12
    out.save(f'{OUT}/{name}', optimize=True)
    print(name, out.size)


def sent_list(label, key):
    data = json.load(open(f'{D}/{label}-swipe-w390.json'))
    return [b['idx'] for b in data[key]['block'] if not b['clone']]


b_static = [b['idx'] for b in json.load(open(f'{D}/before-static-w390.json'))['sentAll']['block']]
a_static = [b['idx'] for b in json.load(open(f'{D}/after-static-w390.json'))['sentAll']['block']]
stack(
    [
        row('before', 'static', f"수정 전 (타겟 커밋) · 진입 후 보낸 노출: {', '.join('#' + str(i) for i in b_static)}", '', '#fff1f3', RED),
        row('after', 'static', f"수정 후 (PR 커밋) · 진입 후 보낸 노출: {', '.join('#' + str(i) for i in a_static)}", '', '#eefaf3', GREEN),
    ],
    'pr-evidence_imp_entry_w390.png',
)
b_sw, a_sw = sent_list('before', 'sentDuringSwipe'), sent_list('after', 'sentDuringSwipe')
stack(
    [
        row('before', 'swipe', f"수정 전 (타겟 커밋) · 넘기는 동안 보낸 노출 {len(b_sw)}건", '빠르게 5번 넘긴 뒤 멈춤 · 보낸 배너 ' + ' '.join('#' + str(i) for i in b_sw) + ' (#3·#4는 지나간 배너)', '#fff1f3', RED),
        row('after', 'swipe', f"수정 후 (PR 커밋) · 넘기는 동안 보낸 노출 {len(a_sw)}건", '빠르게 5번 넘긴 뒤 멈춤 · 보낸 배너 ' + ' '.join('#' + str(i) for i in a_sw) + ' (멈추고 0.3초 뒤 30% 이상)', '#eefaf3', GREEN),
    ],
    'pr-evidence_imp_swipe_w390.png',
)
