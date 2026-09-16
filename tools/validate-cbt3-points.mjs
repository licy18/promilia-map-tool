import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const extractor = 'C:/Codex/AzPr Extractor/outputs';
const config = read(`${extractor}/native-config-2160028-20260915/tables-report.json`);
const lang = read(`${extractor}/native-language-2160028-20260915/chs-report.json`);
const container = read(`${extractor}/native-config-2160028-20260915/table-data-source.json`);
assert.equal(hash(container.source.packPath), container.sha256, 'Live client payload changed');
assert.equal(config.sourceSha256, container.decodedSha256);
assert.equal(lang.sourceSha256, config.sourceSha256);
const expectedHashes = new Map([
    ...config.tables.map(t => [`ResourcesAssets/Config/NewTable/${t.table}.json`, t.sha256]),
    ...lang.tables.map(t => [`ResourcesLang/chs/Table/lang_${t.table}.json`, t.sha256])
]);
const results = [];
for (const key of ['shalulu', 'xinaya', 'fulisi']) {
    const file = `data/official/${key}-worldmap.json`;
    const d = read(file);
    for (const [relative, digest] of Object.entries(d.sourceHashes)) {
        assert.equal(hash(path.join(d.sourceRoot, relative)), digest, relative);
        assert.equal(digest, expectedHashes.get(relative), `Export provenance: ${relative}`);
    }
    const rows = read(path.join(d.sourceRoot, `ResourcesAssets/Config/NewTable/worldmap_${d.sceneId}.json`)).rows;
    const byId = new Map(rows.map(r => [r.id, r]));
    assert.equal(d.points.length, rows.filter(r => r.initStatus === 0).length);
    assert.equal(d.points.length + d.skipped.length, rows.length);
    assert.equal(new Set(d.points.map(p => p.id)).size, d.points.length);
    for (const p of d.points) {
        const r = byId.get(p.raw.id);
        assert.equal(r.initStatus, 0);
        for (const field of Object.keys(p.raw)) assert.deepEqual(p.raw[field], r[field], `${p.id}:${field}`);
        assert.deepEqual([p.game.x, p.game.y, p.game.z], r.position.split('|').map(Number));
        assert.ok(Number.isFinite(p.map.lat) && Number.isFinite(p.map.lng));
        // 独立反投影回世界坐标，容差包含输出坐标三位小数舍入。
        const [sx, sz] = d.transform.sceneSize.split('|').map(Number);
        const [ox, oz] = d.transform.mapOffset.split('|').map(Number);
        const centered = d.transform.mode.includes('centered');
        const x = (p.map.lng / d.transform.mapWidth - (centered ? 0 : 0.5)) * sx;
        const z = (p.map.lat / d.transform.mapHeight - (centered ? 0 : 0.5)) * sz;
        const angle = d.transform.mapRotation * Math.PI / 180;
        assert.ok(Math.abs(Math.cos(angle) * x - Math.sin(angle) * z + ox - p.game.x) < 0.001);
        assert.ok(Math.abs(Math.sin(angle) * x + Math.cos(angle) * z + oz - p.game.z) < 0.001);
        for (const entry of p.capture?.entries || []) assert.ok(entry.timeKeys.length <= 1, `Mixed day/night: ${p.id}`);
    }
    for (const s of d.skipped) {
        assert.equal(s.reason, 'default_disabled');
        assert.deepEqual(s.raw, byId.get(s.id));
        assert.equal(s.raw.initStatus, 1);
    }
    const context = { window: {} };
    vm.runInNewContext(fs.readFileSync(file.replace('.json', '.js'), 'utf8'), context);
    assert.equal(JSON.stringify(context.window.OFFICIAL_POINT_DATA[key]), JSON.stringify(d));
    assert.equal(d.categories.reduce((n, c) => n + c.count, 0), d.points.length);
    assert.equal(d.categories.reduce((n, c) => n + c.inBounds, 0), d.counts.inBounds);
    const old = JSON.parse(execFileSync('git', ['show', `HEAD:${file}`], { maxBuffer: 100 * 1024 * 1024 }));
    const oldIds = new Set(old.points.map(p => p.raw.id));
    const newIds = new Set(d.points.map(p => p.raw.id));
    results.push({ map: key, ...d.counts, addedToRuntime: [...newIds].filter(id => !oldIds.has(id)).length,
        removedFromRuntime: [...oldIds].filter(id => !newIds.has(id)).length,
        sourceFilesChecked: Object.keys(d.sourceHashes).length, transformChanged: ['mapSize', 'mapOffset', 'mapRotation', 'sceneSize'].filter(k => d.transform[k] !== old.transform[k]) });
}
const report = { passed: true, clientVersion: '0.3.0.6', packageVersion: '2160028', liveClientPayloadSha256: container.sha256, decodedContainerSha256: container.decodedSha256, maps: results };
fs.mkdirSync('work/cbt3-points', { recursive: true });
fs.writeFileSync('work/cbt3-points/validation.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
