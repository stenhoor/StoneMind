// A small metadata encoder added by hand to a network without one, so that CI, which has no human network, can check
// the encoder's path: in the reference forward pass (test/human.test.mjs) and on WebGPU (the GPU check, check.js).
// 192 inputs → 5 (ReLU) → 4 (Mish) → the trunk's channels, with weights from a fixed sequence.

/** The encoder, for a trunk of `trunkChannels` channels. */
export function handMadeEncoder(trunkChannels) {
  let seed = 1;
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6;
  const mat = (name, inChannels, outChannels) => ({ name, inChannels, outChannels, weights: Float32Array.from({ length: inChannels * outChannels }, next) });
  const bias = (name, numChannels) => ({ name, numChannels, weights: Float32Array.from({ length: numChannels }, next) });
  return {
    name: 'hand-made',
    metaEncoderVersion: 1,
    numInputMetaChannels: 192,
    mul1: mat('mul1', 192, 5),
    bias1: bias('bias1', 5),
    act1: { name: 'act1', activation: 'relu' },
    mul2: mat('mul2', 5, 4),
    bias2: bias('bias2', 4),
    act2: { name: 'act2', activation: 'mish' },
    mul3: mat('mul3', 4, trunkChannels),
  };
}

/** The model with the hand-made encoder added to its trunk. */
export function withHandMadeEncoder(model) {
  return { ...model, trunk: { ...model.trunk, sgfMetadataEncoder: handMadeEncoder(model.trunk.trunkNumChannels) } };
}
