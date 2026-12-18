import { only, type Route } from '../core';
import { routes as ai } from './ai';
import { routes as core } from './core';
import { routes as logi } from './logi';
import { routes as mkt } from './mkt';
import { routes as ops } from './ops';
import { routes as portal } from './portal';
import { routes as sales } from './sales';

/**
 * 화면 묶음별 가짜 API. 위에서부터 먼저 맞는 것을 쓴다.
 * 점주 포털 것은 portal 에서만 쓴다(알림 등 본사와 같은 경로를 다르게 답한다).
 */
export const ROUTES: Route[] = [...only('portal', portal), ...ai, ...core, ...sales, ...mkt, ...logi, ...ops];
