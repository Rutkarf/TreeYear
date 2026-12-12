import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { isLowPerf } from './app/core/perf-profile';

if (isLowPerf) document.documentElement.classList.add('ty-lite');

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
