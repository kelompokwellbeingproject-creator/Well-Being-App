'use strict';
class EventEmitter {
  constructor() { this._h = {}; }
  on(e, f) { (this._h[e] ||= []).push(f); return this; }
  emit(e, ...a) { (this._h[e] || []).forEach((f) => f(...a)); return true; }
  setMaxListeners() { return this; }
}
module.exports = { EventEmitter };
