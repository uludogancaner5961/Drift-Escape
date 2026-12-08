const KEY = 'driftEscape.save.v1';
const DEF = { money: 0, best: 0, bestTime: 0, cars: ['apex'], car: 'apex', upgrades: {}, maps: ['city'], missions: {}, settings: {} };
export class Economy {
  constructor() {
    this.d = JSON.parse(JSON.stringify(DEF));
    try { Object.assign(this.d, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* corrupt save ignored */ }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* storage unavailable */ } }
}
