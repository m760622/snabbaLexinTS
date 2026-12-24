import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
const root = join(__dirname, '..', '..');
const home = readFileSync(join(root, 'src/HomeView.tsx'), 'utf8');
const gate = readFileSync(join(root, 'scripts/quality-gate.mjs'), 'utf8');
const version = readFileSync(join(root, 'src/version.ts'), 'utf8');

describe('3.5.0 exact badge and long arabic guard, test only', () => {
    it('exact badge only when pinned under non-relevance sort', () => {
        expect(home).not.toContain('data-testid="exact-badge"');
        expect(home).not.toContain('مطابقة حرفية');
        expect(home).toContain("r.exactPinned = effectiveSort !== 'relevance'");
        expect(gate).toContain('exact349');
    });
    it('gate guards long arabic translation wrap and row height', () => {
        expect(gate).toContain('long349');
        expect(gate).toContain('القصور الوظيفي');
        expect(gate).toContain('long349.rowH > 118');
    });
    it('version 3.6.0', () => {
        expect(version).toContain("'3.6.0'");
        expect(gate).toContain('sky346.version !== EXPECTED_VERSION');
    });
});
