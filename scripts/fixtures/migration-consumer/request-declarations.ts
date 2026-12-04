import {trackRequest, createRequestTracker} from 'prismui-core';
import {types} from 'mobx-state-tree';

export const operation = trackRequest();
export const options = operation.options;
export const tracker = createRequestTracker(types.model({}).create());
export const request = tracker.start('data');
