# 사용: python fit_pharaoh.py "C:\Users\...\Downloads\파라오.png"
import sys
from PIL import Image

SRC = sys.argv[1]
OUT = r"C:\My_Project_Pri\2048\www\images\pyramid\pharaoh.webp"
SIZE = 320                      # 화면에선 104px, 폰 3배 화면까지 선명하게
BG = (10, 16, 48)               # 투명한 곳을 채울 색 (대화창 남색)

im = Image.open(SRC).convert("RGBA")
w, h = im.size
s = min(w, h)
left = (w - s) // 2
top = 0 if h > w * 1.1 else (h - s) // 2   # 세로로 길면 위쪽(얼굴) 기준
im = im.crop((left, top, left + s, top + s))

bg = Image.new("RGBA", im.size, BG + (255,))
im = Image.alpha_composite(bg, im).convert("RGB")

# 픽셀 그림이 크게 줄어들 때는 LANCZOS 가 더 깔끔해요. 계단 느낌을 살리고 싶으면 NEAREST 로
im = im.resize((SIZE, SIZE), Image.LANCZOS)
im.save(OUT, "WEBP", quality=92)
print("저장했어요:", OUT, im.size)