"""从当前三测 compact manifest 的逻辑切片提取地图原始贴图。"""
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, r'C:\Codex\AzPr Extractor\scripts')
import UnityPy
from azpr_compact_manifest import parse_manifest
from export_unity_resources import configure_unitypy

ROOT = Path(__file__).resolve().parents[1]
DATA = Path(r'C:\AP\AzurPromilia\AzurPromilia_Game\AzurPromilia_Data')
OUT = ROOT / 'work/cbt3-maps/source-textures'
TERMS = ('ui_texture_minimap_100000', 'ui_texture_minimap_101000',
         'ui_texture_minimap_tex_minimap_100000', 'ui_texture_minimap_tex_minimap_101000',
         'ui_texture_minimap_tex_minimap_200000')

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    configure_unitypy()
    manifest = parse_manifest(DATA / 'StreamingAssets/.res/default_package', resolve_terms=TERMS)
    assert manifest.package_version == '2160028', manifest.package_version
    report = {'client': str(DATA), 'packageVersion': manifest.package_version,
              'manifest': str(manifest.manifest_path),
              'manifestSha256': hashlib.sha256(manifest.manifest_path.read_bytes()).hexdigest(), 'textures': []}
    previous = OUT.parent / 'extraction.json'
    if previous.exists():
        saved = json.loads(previous.read_text(encoding='utf-8'))
        if saved['manifestSha256'] == report['manifestSha256']:
            report['textures'] = saved['textures']
    hits = list(manifest.iter_bundle_hits(TERMS))
    print(f'Found {len(hits)} logical bundles', flush=True)
    for i, name in hits:
        payload = manifest.bundle_bytes(i)
        info = manifest.bundle_info(i)
        cached = [r for r in report['textures'] if r['bundleIndex'] == i]
        if cached and all(r['sliceSha256'] == hashlib.sha256(payload).hexdigest()
                          and (ROOT / r['output']).exists()
                          and r['sha256'] == hashlib.sha256((ROOT / r['output']).read_bytes()).hexdigest() for r in cached):
            continue
        env = UnityPy.load(payload)
        count = 0
        for obj in env.objects:
            if obj.type.name != 'Texture2D':
                continue
            texture = obj.read()
            output = OUT / f'{texture.m_Name}.png'
            assert not any(r['name'] == texture.m_Name for r in report['textures']), texture.m_Name
            image = texture.image
            image.save(output)
            report['textures'].append({'name': texture.m_Name, 'size': list(image.size),
                'mode': image.mode, 'textureFormat': int(texture.m_TextureFormat), 'pathId': obj.path_id,
                'logicalName': name, 'bundleIndex': i, 'packPath': info['packPath'],
                'fileOffset': info['fileOffset'], 'fileSize': info['fileSize'],
                'sliceSha256': hashlib.sha256(payload).hexdigest(),
                'output': str(output.relative_to(ROOT)).replace('\\', '/'),
                'sha256': hashlib.sha256(output.read_bytes()).hexdigest()})
            count += 1
        assert count, name
        print(f'{len(report["textures"])} textures: {name}', flush=True)
    (OUT.parent / 'extraction.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

if __name__ == '__main__':
    main()
