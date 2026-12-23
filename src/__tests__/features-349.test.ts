import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
const root = join(__dirname, '..', '..');
const home = readFileSync(join(root, 'src/HomeView.tsx'), 'utf8');
const gate = readFileSync(join(root, 'scripts/quality-gate.mjs'), 'utf8');
const version = readFileSync(join(root, 'src/version.ts'), 'utf8');

describe('3.4.9 exact badge and long arabic guard, test only', () => {
    it('exact badge only when pinned under non-relevance sort', () => {
        expect(home).toContain('data-testid="exact-badge"');
        expect(home).toContain('مطابقة حرفية');
        expect(home).toContain("r.exactPinned = sortMode !== 'relevance'");
        expect(gate).toContain('exact349');
    });
    it('gate guards long arabic translation wrap and row height', () => {
        expect(gate).toContain('long349');
        expect(gate).toContain('القصور الوظيفي');
        expect(gate).toContain('long349.rowH > 160');
    });
    it('version 3.4.9', () => {
        expect(version).toContain("'3.4.9'");
        expect(gate).toContain("sky346.version !== 'v3.4.9'");
    });
});
