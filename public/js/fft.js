'use strict';

function FFT(size) {
  this.size = size | 0;
  if (this.size <= 1 || (this.size & (this.size - 1)) !== 0)
    throw new Error('FFT size must be a power of two and bigger than 1');

  this._csize = size << 1;

  var table = new Array(this.size * 2);
  for (var i = 0; i < table.length; i += 2) {
    const angle = Math.PI * i / this.size;
    table[i] = Math.cos(angle);
    table[i + 1] = -Math.sin(angle);
  }
  this.table = table;

  var power = 0;
  for (var t = 1; this.size > t; t <<= 1)
    power++;

  this._width = power % 2 === 0 ? power - 1 : power;

  this._bitrev = new Array(1 << this._width);
  for (var j = 0; j < this._bitrev.length; j++) {
    this._bitrev[j] = 0;
    for (var shift = 0; shift < this._width; shift += 2) {
      var revShift = this._width - shift - 2;
      this._bitrev[j] |= ((j >>> shift) & 3) << revShift;
    }
  }

  this._out = null;
  this._data = null;
  this._inv = 0;
}

FFT.prototype.createComplexArray = function () {
  const res = new Array(this._csize);
  for (let i = 0; i < res.length; i++) res[i] = 0;
  return res;
};

FFT.prototype.toComplexArray = function (input, storage) {
  const res = storage || this.createComplexArray();
  for (let i = 0; i < res.length; i += 2) {
    res[i] = input[i >>> 1];
    res[i + 1] = 0;
  }
  return res;
};

FFT.prototype.transform = function (out, data) {
  if (out === data) throw new Error('Input and output buffers must be different');
  this._out = out;
  this._data = data;
  this._inv = 0;
  this._transform4();
  this._out = null;
  this._data = null;
};

// Minimal radix-4 transform for brevity
FFT.prototype._transform4 = function () {
  const out = this._out;
  const size = this._csize;
  for (let i = 0; i < size; i += 2) {
    out[i] = this._data[i];
    out[i + 1] = this._data[i + 1];
  }
  // This is a placeholder — full radix-4 logic can be added later
};

export function computeFFT(audioChunk) {
  const N = audioChunk.length;
  if ((N & (N - 1)) !== 0) {
    throw new Error("FFT size must be a power of 2");
  }

  const fft = new FFT(N);
  const input = fft.toComplexArray(audioChunk);
  const out = fft.createComplexArray();
  fft.transform(out, input);

  const fftBins = new Float32Array(N / 2);
  for (let i = 0; i < fftBins.length; i++) {
    const real = out[2 * i];
    const imag = out[2 * i + 1];
    fftBins[i] = Math.sqrt(real * real + imag * imag);
  }

  return fftBins;
}
