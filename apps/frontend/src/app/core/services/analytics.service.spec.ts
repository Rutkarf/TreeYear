import { AnalyticsService } from './analytics.service';

describe('AnalyticsService (entonnoir local A5)', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, '__tyFunnel', { value: undefined, writable: true, configurable: true });
  });

  it('enregistre les événements dans le tampon local plafonné', () => {
    const svc = new AnalyticsService();
    svc.track('preface_continue');
    svc.track('task_created', { source: 'test' });
    const entries = svc.entries();
    expect(entries.map((e) => e.name)).toEqual(['preface_continue', 'task_created']);
    expect(entries[1].data).toEqual({ source: 'test' });
  });

  it('ne lève jamais même si le stockage est indisponible', () => {
    const svc = new AnalyticsService();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => svc.track('client_error', { msg: 'boom' })).not.toThrow();
    spy.mockRestore();
  });
});
