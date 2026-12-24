import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
const root = join(__dirname, '..', '..');
const gate = readFileSync(join(root, 'scripts/quality-gate.mjs'), 'utf8');
const version = readFileSync(join(root, 'src/version.ts'), 'utf8');
const home = readFileSync(join(root, 'src/HomeView.tsx'), 'utf8');
const css = readFileSync(join(root, 'assets/css/design-system.css'), 'utf8');

describe('3.5.0 exact badge absence and unified version check, test only', () => {
    it('gate guards exact badge absence under relevance sort', () => {
        expect(gate).toContain('exact350');
        expect(gate).toContain('exact350.badges !== 0');
    });
    it('one version check reads src/version.ts, no hardcoded version in gate', () => {
        expect(gate).toContain('EXPECTED_VERSION');
        expect(gate).toContain("readFileSync(path.resolve('src/version.ts')");
        expect(gate).not.toMatch(/version !== 'v3\./);
        expect(gate).not.toMatch(/appVer\.text !== 'v3\./);
    });
    it('dense row: dot beside swedish, smaller buttons, dedupe normalized', () => {
        expect(gate).toContain('density350');
        expect(home).toContain("normalize('NFC')");
        expect(css).toContain('3.5.0: كثافة صف النتيجة');
        expect(css).toContain('.smart-card-compact .compact-btns { display: flex; flex-direction: column;');
        expect(home).toContain('data-testid="type-dot"');
        expect(home).not.toContain('root-beside-arabic');
        expect(home).not.toContain('data-testid="exact-badge"');
        expect(gate).toContain('voice350');
        expect(gate).toContain('voice350-settings');
        expect(home).toContain('svFont');
    });
    it('version 3.6.0', () => {
        expect(version).toContain("'3.6.0'");
    });
});


describe('3.5.0 mic two sessions', () => {
  it('second session starts after first ends/errors', async () => {
    const instances: any[] = [];
    class FakeRec { onresult: any; onend: any; onerror: any; lang=''; start=vi.fn(); abort=vi.fn(); stop=vi.fn(); constructor(){ instances.push(this); } }
    (window as any).SpeechRecognition = FakeRec;
    const { VoiceSearchManager } = await import('../utils/utils');
    const ends: number[] = [];
    expect(VoiceSearchManager.init(() => {}, () => ends.push(1))).toBe(true);
    expect(VoiceSearchManager.start('sv-SE')).toBe(true);
    instances[0].onerror({ error: 'no-speech' });
    expect(VoiceSearchManager.isListening).toBe(false);
    expect(VoiceSearchManager.recognition).toBeNull();
    expect(ends.length).toBe(1);
    expect(VoiceSearchManager.init(() => {}, () => ends.push(1))).toBe(true);
    expect(VoiceSearchManager.start('ar-SA')).toBe(true);
    expect(instances[1].start).toHaveBeenCalledTimes(1);
    instances[1].onend();
    expect(VoiceSearchManager.isListening).toBe(false);
    expect(ends.length).toBe(2);
  });
});
