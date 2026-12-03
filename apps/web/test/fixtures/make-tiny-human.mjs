// A tiny KataGo network with a metadata encoder, as KataGo's human network has: model version 15, KataGo's text model
// format, made-up weights from a fixed seed. It stands in for b18c384nbt-humanv0 (99 MB) in the app's tests: Files
// recognises it, and the browser engine runs it beside a main network or alone. Its moves mean nothing.
//
//   node apps/web/test/fixtures/make-tiny-human.mjs    writes tiny-humanv0.txt.gz beside this file
//
// The layout follows KataGo's model files as packages/engine-webgpu/src/model/parse.ts reads them. test/weights.test.mjs
// checks that the committed file holds what this writes.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const C = 8; // trunk channels
const MID = 8; // ordinary block's middle channels
const REG = 8; // gpool block's regular channels
const GP = 4; // gpool channels
const META = 8; // the metadata encoder's hidden channels
const P = 4; // policy head channels
const G = 4; // policy head gpool channels
const PASS = 4; // the pass output's hidden channels
const V1 = 4; // value head channels
const V2 = 8; // value head hidden channels

/** The model file's text. */
export function tinyHumanModelText() {
  let state = 0x2545f491;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
  const out = [];
  const line = (...tokens) => out.push(tokens.join(' '));
  const floats = (n, scale = 0.2) => line(...Array.from({ length: n }, () => ((random() * 2 - 1) * scale).toFixed(4)));
  const conv = (name, size, inC, outC) => {
    line(name, size, size, inC, outC, 1, 1);
    floats(size * size * inC * outC);
  };
  const bn = (name, n) => {
    line(name, n, '1e-05', 1, 1);
    line(...Array(n).fill('0'));
    line(...Array(n).fill('1'));
    line(...Array.from({ length: n }, () => (0.9 + random() * 0.2).toFixed(4)));
    floats(n, 0.05);
  };
  const act = (name) => line(name, 'ACTIVATION_RELU');
  const matMul = (name, inC, outC) => {
    line(name, inC, outC);
    floats(inC * outC);
  };
  const matBias = (name, n) => {
    line(name, n);
    floats(n, 0.05);
  };

  // Header: name, version, input channels, post-processing, metaEncoderVersion 1, two rules flags, five reserved.
  line('tiny-humanv0', 15, 22, 19);
  line('20.0 20.0 20.0 20.0 40.0 0.25 150.0');
  line(1, 0, 0, 0, 0, 0, 0, 0);
  // Trunk: blocks, channels (trunk, mid, regular, dilated, gpool), norm kind 0 and five reserved.
  line('trunk', 2, C, MID, REG, 0, GP);
  line(0, 0, 0, 0, 0, 0);
  conv('model.conv_spatial', 3, 22, C);
  matMul('model.linear_global', 19, C);
  line('model.metadata_encoder', 192);
  matMul('model.metadata_encoder.mul1', 192, META);
  matBias('model.metadata_encoder.bias1', META);
  act('model.metadata_encoder.act1');
  matMul('model.metadata_encoder.mul2', META, META);
  matBias('model.metadata_encoder.bias2', META);
  act('model.metadata_encoder.act2');
  matMul('model.metadata_encoder.mul3', META, C);
  line('ordinary_block', 'model.blocks.0');
  bn('model.blocks.0.norm1', C);
  act('model.blocks.0.act1');
  conv('model.blocks.0.conv1', 3, C, MID);
  bn('model.blocks.0.norm2', MID);
  act('model.blocks.0.act2');
  conv('model.blocks.0.conv2', 3, MID, C);
  line('gpool_block', 'model.blocks.1');
  bn('model.blocks.1.norm1', C);
  act('model.blocks.1.act1');
  conv('model.blocks.1.conv1r', 3, C, REG);
  conv('model.blocks.1.conv1g', 3, C, GP);
  bn('model.blocks.1.normg', GP);
  act('model.blocks.1.actg');
  matMul('model.blocks.1.linear_g', GP * 3, REG);
  bn('model.blocks.1.norm2', REG);
  act('model.blocks.1.act2');
  conv('model.blocks.1.conv2', 3, REG, C);
  bn('model.norm_trunkfinal', C);
  act('model.act_trunkfinal');
  // Policy head (two output channels, as from model version 12; the pass output's hidden layer from version 15).
  line('model.policy_head');
  conv('model.policy_head.conv1p', 1, C, P);
  conv('model.policy_head.conv1g', 1, C, G);
  bn('model.policy_head.biasg', G);
  act('model.policy_head.actg');
  matMul('model.policy_head.linear_g', G * 3, P);
  bn('model.policy_head.bias2', P);
  act('model.policy_head.act2');
  conv('model.policy_head.conv2p', 1, P, 2);
  matMul('model.policy_head.linear_pass', G * 3, PASS);
  matBias('model.policy_head.linear_pass_bias', PASS);
  act('model.policy_head.act_pass');
  matMul('model.policy_head.linear_pass2', PASS, 2);
  // Value head.
  line('model.value_head');
  conv('model.value_head.conv1', 1, C, V1);
  bn('model.value_head.bias1', V1);
  act('model.value_head.act1');
  matMul('model.value_head.linear2', V1 * 3, V2);
  matBias('model.value_head.bias2', V2);
  act('model.value_head.act2');
  matMul('model.value_head.linear_valuehead', V2, 3);
  matBias('model.value_head.bias_valuehead', 3);
  matMul('model.value_head.linear_miscvaluehead', V2, 6);
  matBias('model.value_head.bias_miscvaluehead', 6);
  conv('model.value_head.conv_ownership', 1, V1, 1);
  return out.join('\n') + '\n';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(new URL('./tiny-humanv0.txt.gz', import.meta.url), gzipSync(tinyHumanModelText(), { level: 9 }));
}
