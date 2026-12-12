import { lazy } from 'react';

/** The MQTT form and panel load on first use (their own chunk). */
export const LazyMqttConnectionForm = lazy(() => import('./mqtt-connection-form').then((module) => ({ default: module.MqttConnectionForm })));
export const LazyMqttConnectionPanel = lazy(() => import('./mqtt-connection-panel').then((module) => ({ default: module.MqttConnectionPanel })));
