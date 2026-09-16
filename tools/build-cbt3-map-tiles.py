"""以客户端总览图核验分块方向，生成无损本地地图瓦片。"""
import hashlib
import json
import shutil
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work/cbt3-maps'
SOURCE = WORK / 'source-textures'
OUTPUT = ROOT / 'maps/cbt3-2160028'

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def main():
    extraction = json.loads((WORK / 'extraction.json').read_text(encoding='utf-8'))
    assert extraction['packageVersion'] == '2160028'
    for row in extraction['textures']:
        assert digest(ROOT / row['output']) == row['sha256']
    OUTPUT.mkdir(parents=True, exist_ok=True)
    report = {'packageVersion': '2160028', 'manifestSha256': extraction['manifestSha256'], 'maps': [], 'files': {}}
    for key, area in [('shalulu', '200000'), ('xinaya', '100000'), ('fulisi', '101000')]:
        overview = Image.open(SOURCE / f'tex_miniMap_{area}.png').convert('RGBA')
        if key == 'shalulu':
            target = OUTPUT / 'shalulu.png'
            shutil.copyfile(SOURCE / f'tex_miniMap_{area}.png', target)
            report['maps'].append({'map': key, 'nativeSize': list(overview.size), 'sourceTextures': 1})
            report['files'][str(target.relative_to(OUTPUT)).replace('\\', '/')] = digest(target)
            continue
        full = Image.new('RGBA', (8192, 8192))
        for row in range(8):
            for col in range(8):
                with Image.open(SOURCE / f'tex_miniMap_{area}_{row}_{col}.png') as tile:
                    assert tile.size == (1024, 1024)
                    full.paste(tile, (col * 1024, row * 1024))
        # 三测同源低清总览与分块拼图比较，防止转置、上下/左右翻转。
        preview = full.resize((512, 512), Image.Resampling.LANCZOS)
        ref = overview.resize((512, 512), Image.Resampling.LANCZOS)
        mse = float(np.mean((np.asarray(preview, dtype=float) - np.asarray(ref, dtype=float)) ** 2))
        assert mse < 5, (key, mse)
        preview.save(WORK / f'{key}-assembled-preview.png')
        total = 0
        # 显示坐标16384，对应三测贴图8192。z7为原始像素，z8由Leaflet放大。
        for zoom in range(4, 8):
            size = 16384 // 2 ** (8 - zoom)
            level = full if size == 8192 else full.resize((size, size), Image.Resampling.LANCZOS)
            count = size // 256
            folder = OUTPUT / key / str(zoom)
            folder.mkdir(parents=True, exist_ok=True)
            for y in range(count):
                for x in range(count):
                    target = folder / f'tile-{x-count//2}_{y-count//2}.png'
                    tile = level.crop((x*256, y*256, (x+1)*256, (y+1)*256))
                    tile.save(target, compress_level=6)
                    with Image.open(target) as restored:
                        assert restored.tobytes() == tile.tobytes()
                    report['files'][str(target.relative_to(OUTPUT)).replace('\\', '/')] = digest(target)
                    total += 1
            print(f'{key} z{zoom}: {count*count} tiles', flush=True)
        report['maps'].append({'map': key, 'nativeSize': [8192, 8192], 'sourceTextures': 64,
                              'tiles': total, 'zoomLevels': [4, 5, 6, 7], 'overviewMse': mse,
                              'layout': 'name suffix row_col, top-left origin', 'pixelRoundtrip': True})
    report['totalBytes'] = sum((OUTPUT / f).stat().st_size for f in report['files'])
    (OUTPUT / 'manifest.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({'maps': report['maps'], 'totalBytes': report['totalBytes']}, ensure_ascii=False), flush=True)

if __name__ == '__main__':
    main()
