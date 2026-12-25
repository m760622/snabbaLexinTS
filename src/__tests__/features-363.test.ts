import { describe, it, expect } from 'vitest';
import fs from 'fs';
describe('3.6.3 joke two lines + daily word two lines', () => {
  it('joke punchline merged into sv/ar lines, no separate punchline block', () => {
    const s = fs.readFileSync('src/components/DailyCard.tsx','utf8');
    expect(s).toContain('daily-joke-sv');
    expect(s).not.toContain('daily-joke-punchline');
    expect(s).toContain('3.6.3');
  });
  it('daily word arabic dynamic font max two lines no clip', () => {
    const s = fs.readFileSync('src/components/HomeExtras.tsx','utf8');
    expect(s).toContain('daily-word-ar');
    expect(s).toContain("word.arabic.length > 42 ? '0.88rem'");
  });
  it('version 3.6.3', () => {
    expect(fs.readFileSync('src/version.ts','utf8')).toContain("'3.6.3'");
    expect(JSON.parse(fs.readFileSync('package.json','utf8')).version).toBe('3.6.3');
    expect(JSON.parse(fs.readFileSync('public/version.json','utf8')).version).toBe('3.6.3');
    expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj','utf8')).toContain('MARKETING_VERSION = 3.6.3;');
  });
});
