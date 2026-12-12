import { R4v3TokenFxService } from './r4v3-token-fx.service';

describe('R4v3TokenFxService (relais OVNI ↔ jeton R4V3)', () => {
  it('publie des pulses séquencés avec origine et accent', () => {
    const svc = new R4v3TokenFxService();
    expect(svc.pulse()).toBeNull();
    svc.celebrate('validate', { accent: 0x1faa56 });
    const first = svc.pulse();
    svc.celebrate('step', { origin: 'carousel', dir: -1 });
    const second = svc.pulse();
    expect(first?.kind).toBe('validate');
    expect(first?.origin).toBe('ovni');
    expect(first?.accent).toBe(0x1faa56);
    expect(first?.big).toBe(false);
    expect(second?.seq).toBe((first?.seq ?? 0) + 1);
    expect(second?.origin).toBe('carousel');
    expect(second?.dir).toBe(-1);
  });

  it('marque les grandes célébrations', () => {
    const svc = new R4v3TokenFxService();
    svc.celebrate('enter', { big: true });
    expect(svc.pulse()?.big).toBe(true);
  });
});
