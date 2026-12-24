/* Envia el so del micròfon en blocs de 1.024 mostres. */
class Captura extends AudioWorkletProcessor {
  constructor() { super(); this.bloc = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const canal = inputs[0][0];
    if (canal) for (const x of canal) {
      this.bloc[this.n++] = x;
      if (this.n === 1024) { this.port.postMessage(this.bloc.slice()); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('captura', Captura);
