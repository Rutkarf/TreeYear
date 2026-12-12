import { Injectable } from '@angular/core';

/** Immersive redeem / ritual sounds (TreeYear CDC). */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private redeem?: HTMLAudioElement;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('ty-audio-muted') === '1';
    } catch {
      /* private mode */
    }
  }

  setMuted(value: boolean) {
    this.muted = value;
    try {
      localStorage.setItem('ty-audio-muted', value ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  isMuted() {
    return this.muted;
  }

  playRedeem() {
    if (this.muted || typeof Audio === 'undefined') return;
    try {
      if (!this.redeem) {
        this.redeem = new Audio('/assets/audio/m4t3r_redeem_rawtekno.wav');
        this.redeem.preload = 'auto';
        this.redeem.volume = 0.72;
      }
      this.redeem.currentTime = 0;
      void this.redeem.play().catch(() => {
        /* autoplay policy — ignore until user gesture */
      });
    } catch {
      /* ignore */
    }
  }
}
