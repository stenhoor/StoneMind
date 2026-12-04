/**
 * The network on WebGPU: weights uploaded once, a plan of dispatches built once for a board size and a largest batch,
 * then each evaluation is one write of the inputs, one submit and one readback.
 *
 * The layer order and maths follow the reference forward pass (`../reference/forward.ts`), which follows KataGo's
 * Eigen backend. Positions on smaller boards are placed in the top-left corner of the plan's board and masked, as
 * KataGo does with its fixed-size network buffers.
 */
import type { Activation, BatchNormLayer, Block, ConvLayer, MatMulLayer, MatBiasLayer, ModelDesc, TransformerAttentionBlock, TransformerRMSNorm } from '../model/types.js';
import { applyScale8, scale8Applies } from '../model/scale8.js';
import { unsupportedAttention, type NetInput, type RawOutputs } from '../reference/forward.js';
import type { EngineDevice } from './device.js';
import { toFloat16Array } from './f16.js';
import { ACT, ATTENTION, BN_ACT, BN_ACT_V2, CONV, RMS_NORM, ROPE, SWIGLU, CONV_TILE_M, CONV_TILE_N, GEMM_DEFAULT, GEMM_MMA, gemmMmaTile, MATRIX_GEMM_BY_BATCH, matrixGemmFits, type GemmMmaConfig, GEMM_V2, GEMM_V3, GEMM_V3_BY_BATCH, GEMM_V3_DEFAULT, gemmV3Tile, type GemmV3Config, defaultGemm, defaultGemmConfig, gemmTile, type GemmConfig, GPOOL, MATVEC, WINO_GEMM, WINO_IN, WINO_IN_V2, WINO_IN_V3, WINO_OUT, WINO_OUT_V2, WINO_OUT_V3, winoTransformChannels, winogradWeights, type Elem } from './kernels.js';
import { BufferUsage, MapMode, type GPUBindGroup, type GPUBuffer, type GPUComputePassEncoder, type GPUComputePipeline, type GPUDevice, type GPUQuerySet } from './webgpu.js';

export interface GpuNetworkOptions {
  /** The plan's board size (default 19 × 19). Smaller boards fit in its top-left corner. */
  xSize?: number;
  ySize?: number;
  /** The largest batch the plan accepts (default 1). */
  maxBatch?: number;
  /** Run 3×3 convolutions with Winograd F(4×4,3×3) (default true); false uses the implicit GEMM for every size. */
  winograd?: boolean;
  /** With Winograd, apply a preceding batch norm and activation inside the input transform (default true). */
  fuse?: boolean;
  /**
   * Storage precision of activations and convolution weights. Default: 'f16' where the device has the feature
   * `shader-f16` (as native KataGo's GPU backends use fp16 by default; results are within KataGo's own fp16 limits,
   * which the GPU check tests), otherwise 'f32'. 'f16' needs `shader-f16`; arithmetic stays f32 either way.
   */
  precision?: 'f32' | 'f16';
  /**
   * Run KataGo's scale8 transform on the model first (`model/scale8.ts`), as KataGo's OpenCL backend does, keeping
   * activations inside fp16's range. Default: on for 'f16', off for 'f32'. Results are returned unscaled either way.
   * As in KataGo, it is skipped for models it isn't defined for (`scale8Applies`): transformer networks, a trunk tip
   * with SiLU, or a trunk without batch norm.
   */
  scale8?: boolean;
  /**
   * The matrix-multiply kernel for the Winograd GEMMs and 1×1 convolutions (default: `defaultGemm` for the adapter's
   * vendor, 'v3' except on Apple GPUs): 'v3' is GEMM v2's tiles with vector reads from workgroup memory and the next
   * chunk prefetched (`GEMM_V3`); 'v2' is the generic unrolled GEMM (`GEMM_V2`). Both run 1×1 convolutions as a
   * plain GEMM per batch position. 'v1' keeps the first kernels (the Winograd GEMM and the implicit-GEMM convolution).
   * On Edge with an RTX 3080 Laptop GPU, v2 was 1.11–1.29× faster than v1 at batches 8–64 in every variant
   * (docs/spikes/results/2026-11-b18-webgpu-gemm-v2.md), and v3 faster than v2 (docs/spikes/results/2026-11-b18-gemm-v3.md).
   */
  gemm?: 'v1' | 'v2' | 'v3';
  /**
   * GEMM v2's shape. Default: `defaultGemmConfig` for the adapter's vendor and `precision` (measured per device; f16
   * arithmetic only with f16 storage). arith 'f16' and
   * 'f16x2' need the device feature `shader-f16`.
   */
  gemmConfig?: GemmConfig;
  /**
   * GEMM v3's shape, for calls of every size. Default: the shape `GEMM_V3_BY_BATCH` gives for the call's batch size
   * (a narrower tile for one or two positions, otherwise `GEMM_V3_DEFAULT`, 4 × 8 per thread, chunks of 16).
   */
  gemmV3Config?: GemmV3Config;
  /**
   * Experimental: 'mma' runs the Winograd GEMMs on matrix hardware (\`GEMM_MMA\`, with the weights stored transposed).
   * It needs \`precision: 'f16'\` and the device feature \`chromium-experimental-subgroup-matrix\` with an f16 → f32
   * 16 × 16 × 16 shape, which browsers offer only behind a switch today. Other GEMMs keep \`gemm\`.
   */
  winoGemm?: 'mma';
  /** The matrix GEMM's shape for \`winoGemm: 'mma'\` (default 2 × 1 accumulators, direct loads). */
  winoGemmMmaConfig?: GemmMmaConfig;
  /**
   * Matrix hardware for the Winograd GEMMs and 1×1 convolutions (default 'auto'). With 'auto', where the device offers
   * subgroup matrices with an f16 → f32 16 × 16 × 16 shape (\`chromium-experimental-subgroup-matrix\`, which browsers
   * offer only behind a switch today), \`precision\` is 'f16' and \`gemm\` is 'v2' or 'v3', each such GEMM runs on
   * \`GEMM_MMA\` with the shape \`MATRIX_GEMM_BY_BATCH\` gives for the call's batch size, on the same weights. A GEMM
   * whose shape doesn't fit keeps \`gemm\`. Elsewhere, and with 'off', nothing changes. On the owner's RTX 3080 Laptop
   * GPU the matrix GEMM was faster than GEMM v3 for b18 at every batch measured, 1 to 64
   * (docs/spikes/results/2026-11-b18-matrix-ladder.md). \`winoGemm: 'mma'\` takes precedence for the Winograd GEMMs.
   */
  matrix?: 'auto' | 'off';
  /**
   * The Winograd input and output transforms together. 'v2' stages each board through workgroup memory (`WINO_IN_V2`,
   * `WINO_OUT_V2`): adjacent reads and writes, and a fused batch norm applied once per point. 'v3' is v2 reading
   * (input) or writing (output) each workgroup's boards as contiguous vec4 spans (`WINO_IN_V3`, `WINO_OUT_V3`). `winoIn`
   * and `winoOut` override it for one transform each; without any of the three, both are 'v3'.
   */
  winoTransforms?: 'v1' | 'v2' | 'v3';
  /**
   * The Winograd input transform (default 'v3'). On the owner's RTX 3080 Laptop GPU, v3 took 25% less time than v2 at
   * batch 16, interleaved with it (docs/spikes/results/2026-11-b18-transform-ladder.md); v2 had been faster than v1
   * (docs/spikes/results/2026-11-b18-steady.md).
   */
  winoIn?: 'v1' | 'v2' | 'v3';
  /**
   * The Winograd output transform (default 'v3'). On the same GPU, v3 took 24% less time than v1 at batch 16, interleaved
   * with it; of v1 and v2, neither had been consistently faster.
   */
  winoOut?: 'v1' | 'v2' | 'v3';
  /**
   * The batch norm + activation kernel (default 'v3'): v1 handles one value per thread (`BN_ACT`), v2 4 and v3 8
   * (`BN_ACT_V2`), where the layer's channels are a multiple of that; other layers use v1. On the owner's laptop at
   * batch 16, each alone: v1 at 55.1–56.1% of copy bandwidth, v2 78.9–84.1%, v3 78.4–85.1% (median 83.7%)
   * (`docs/spikes/results/2026-11-b18-bn-act.md`).
   */
  bnAct?: 'v1' | 'v2' | 'v3';
  /**
   * How many {@link GpuNetwork.evaluate} calls may be in flight at once (default 2). While one call's outputs are read
   * back, the next call's inputs are written and its work submitted, so the GPU doesn't wait for the page between calls.
   * Each call in flight has its own readback buffer: a buffer being mapped can't be used by queued work (WebGPU,
   * `GPUBuffer` "unavailable" while mapped). Every other buffer is shared: `writeBuffer` and `submit` both run their
   * work on the queue timeline in the order they are called, so each call's work sees its own inputs. 1 runs one call
   * at a time.
   */
  maxInFlight?: number;
}

/** An op as the plan builder records it, before its shader is compiled. */
interface OpSpec {
  kind: string;
  code: string;
  buffers: GPUBuffer[];
  workgroups: (n: number) => [number, number] | [number, number, number];
  /** The least work the op needs at batch n (measurement only, see {@link OpWork}). */
  work: (n: number) => { flops: number; bytes: number };
  /** The batch sizes the op runs at (default all): ops that do the same work for different batch sizes. */
  when?: (n: number) => boolean;
}

/**
 * The least work one dispatch needs at a batch size (measurement only): \`flops\` counts multiplies and adds as 2 per
 * multiply-add (for the Winograd transforms, as dense 6×6 matrix products); \`bytes\` counts each input, weight and
 * output element once, at its stored size (an accumulated output is read and written).
 */
export interface OpWork {
  kind: string;
  flops: number;
  bytes: number;
}

/** Timings from {@link GpuNetwork.profile}. GPU times come from timestamp queries, in nanoseconds as the browser reports them. */
export interface GpuProfile {
  batch: number;
  /** Wall-clock time of the whole evaluation in milliseconds: input upload, GPU work and readback. */
  wallMs: number;
  /** mode 'pass': GPU time of the network's single compute pass. */
  passNs?: number;
  /** mode 'ops': GPU time of each dispatch, each run in its own compute pass, in plan order. */
  ops?: { kind: string; ns: number }[];
}

interface Op {
  /** What the op is, for profiles (several kinds can share one pipeline). */
  kind: string;
  pipeline: GPUComputePipeline;
  bindGroup: GPUBindGroup;
  workgroups: (n: number) => [number, number] | [number, number, number];
  work: (n: number) => { flops: number; bytes: number };
  when?: (n: number) => boolean;
}

interface OutputRegion {
  name: 'policy' | 'pass' | 'value' | 'scoreValue' | 'ownership';
  buffer: GPUBuffer;
  /** Floats per position. */
  perBatch: number;
  stagingOffset: number;
}

const STORAGE = BufferUsage.STORAGE | BufferUsage.COPY_DST | BufferUsage.COPY_SRC;
const MAX_GROUPS = 65535;

function splitGroups(groups: number): [number, number] {
  if (groups <= MAX_GROUPS) return [Math.max(groups, 1), 1];
  const y = Math.ceil(groups / MAX_GROUPS);
  return [Math.ceil(groups / y), y];
}

/** Conv weights from [oc][ic][ky][kx] to the GEMM layout [k][oc], k = (ic, ky, kx). */
function convWeightsKxOc(layer: ConvLayer): Float32Array {
  const K = layer.inChannels * layer.convYSize * layer.convXSize;
  const oc = layer.outChannels;
  const out = new Float32Array(K * oc);
  for (let o = 0; o < oc; o++) for (let k = 0; k < K; k++) out[k * oc + o] = layer.weights[o * K + k]!;
  return out;
}

/** A batch norm's merged scales, then its merged biases. */
function mergedScaleBias(bn: BatchNormLayer): Float32Array {
  const sb = new Float32Array(2 * bn.numChannels);
  sb.set(bn.mergedScale, 0);
  sb.set(bn.mergedBias, bn.numChannels);
  return sb;
}

function maxChannels(model: ModelDesc): number {
  let m = 0;
  const conv = (c: ConvLayer | MatMulLayer) => (m = Math.max(m, c.inChannels, c.outChannels));
  const block = (b: Block): void => {
    if (b.kind === 'ordinary') [b.regularConv, b.finalConv].forEach(conv);
    else if (b.kind === 'gpool') [b.regularConv, b.gpoolConv, b.finalConv].forEach(conv);
    else if (b.kind === 'transformer_attention') [b.qProj, b.kProj, b.vProj, b.outProj].forEach(conv);
    else if (b.kind === 'transformer_ffn') [b.linear1, b.linear2, ...(b.linearGate ? [b.linearGate] : [])].forEach(conv);
    else {
      [b.preConv, b.postConv].forEach(conv);
      b.blocks.forEach(block);
    }
  };
  conv(model.trunk.initialConv);
  // The metadata encoder's first hidden layer goes through a scratch vector of this size.
  if (model.trunk.sgfMetadataEncoder) conv(model.trunk.sgfMetadataEncoder.mul1);
  model.trunk.blocks.forEach(block);
  const p = model.policyHead;
  const v = model.valueHead;
  [p.p1Conv, p.g1Conv, p.p2Conv, v.v1Conv, v.vOwnershipConv].forEach(conv);
  return m;
}

function nestingDepth(blocks: readonly Block[]): number {
  let d = 0;
  for (const b of blocks) if (b.kind === 'nested_bottleneck') d = Math.max(d, 1 + nestingDepth(b.blocks));
  return d;
}

/** One network call recorded by {@link GpuNetwork.startTrace} (measurement only). */
export interface CallTrace extends CallTiming {
  /** performance.now() when the call started (packing), was submitted, its outputs could be read, and it returned. */
  startMs: number;
  submittedMs: number;
  mappedMs: number;
  doneMs: number;
  /** GPU timestamps (ns, the browser's timebase) at the start and end of the call's compute pass. */
  gpuBeginNs: number;
  gpuEndNs: number;
}

/** See {@link GpuNetwork.lastCallTiming}. */
export interface CallTiming {
  batch: number;
  packMs: number;
  writeMs: number;
  encodeMs: number;
  submitMs: number;
  waitMs: number;
  readMs: number;
  unpackMs: number;
  totalMs: number;
}

export class GpuNetwork {
  readonly model: ModelDesc;
  readonly xSize: number;
  readonly ySize: number;
  readonly maxBatch: number;
  readonly device: GPUDevice;
  readonly #area: number;
  readonly #ops: Op[] = [];
  readonly #owned: GPUBuffer[] = [];
  readonly #outputs: OutputRegion[] = [];
  #dyn!: GPUBuffer;
  #input!: GPUBuffer;
  /**
   * Per position: the global inputs, then (for a network with a metadata encoder) its second hidden layer, so that one
   * matrix multiply adds both to the trunk.
   */
  #global!: GPUBuffer;
  /** The metadata inputs (KataGo's human network only). */
  #meta?: GPUBuffer;
  /** Readback buffers not in use, one per call that may be in flight. */
  #stagings: GPUBuffer[] = [];
  /** Calls waiting for readback buffers, first come first served. */
  #waiting: { count: number; grant: (stagings: GPUBuffer[]) => void }[] = [];
  #stagingFloats = 0;
  /** How many evaluations may be in flight at once (the option `maxInFlight`). */
  readonly maxInFlight: number;
  readonly #specs: OpSpec[] = [];
  readonly #elems = new Map<GPUBuffer, Elem>();
  /** The model the plan runs: `model`, or its scale8 transform. */
  #desc!: ModelDesc;
  /** What raw outputs are multiplied by on readback: 8 with scale8, else 1. */
  #outputFactor = 1;
  #elem: Elem = 'f32';
  #gemm: 'v1' | 'v2' | 'v3' = 'v2';
  #gemmConfig: GemmConfig = GEMM_DEFAULT;
  #gemmV3Config: GemmV3Config = GEMM_V3_DEFAULT;
  /** The storage precision the plan uses (the option `precision`, or the device's default). */
  get precision(): Elem {
    return this.#elem;
  }
  /** The matrix-multiply kernel the plan uses for the Winograd GEMMs and 1×1 convolutions. */
  get gemm(): 'v1' | 'v2' | 'v3' {
    return this.#gemm;
  }
  #gemmV3ByBatch = false;
  /** GEMM v3's shape, when {@link gemm} is 'v3': the one asked for, or with {@link gemmV3ByBatch} the largest calls'. */
  get gemmV3Config(): GemmV3Config {
    return this.#gemmV3Config;
  }
  /** Whether GEMM v3's shape follows the call's batch size (`GEMM_V3_BY_BATCH`): 'v3' with no shape asked for. */
  get gemmV3ByBatch(): boolean {
    return this.#gemmV3ByBatch;
  }
  /**
   * The GEMM kernels for the plan's 'v2' or 'v3' GEMM, each with its tile and the batch sizes it runs (`lo` to `hi`):
   * one for every size, or GEMM v3's shapes by batch size.
   */
  #gemmKernels(aT: Elem, bT: Elem, cT: Elem): { code: string; tm: number; tn: number; lo: number; hi: number }[] {
    if (this.#gemm !== 'v3') return [{ code: GEMM_V2(aT, bT, cT, this.#gemmConfig), ...gemmTile(this.#gemmConfig), lo: 1, hi: Infinity }];
    if (!this.#gemmV3ByBatch) return [{ code: GEMM_V3(aT, bT, cT, this.#gemmV3Config), ...gemmV3Tile(this.#gemmV3Config), lo: 1, hi: Infinity }];
    // Each range's shape, for the ranges the plan's largest batch reaches.
    const kernels: { code: string; tm: number; tn: number; lo: number; hi: number }[] = [];
    let lo = 1;
    for (const { maxBatch, config } of GEMM_V3_BY_BATCH) {
      if (lo <= this.maxBatch) kernels.push({ code: GEMM_V3(aT, bT, cT, config), ...gemmV3Tile(config), lo, hi: maxBatch });
      lo = maxBatch + 1;
    }
    return kernels;
  }
  #lastCallTiming: CallTiming | null = null;
  #trace: CallTrace[] | null = null;
  #traceQueries = new Map<GPUBuffer, { set: GPUQuerySet; resolve: GPUBuffer }>();

  /**
   * Start recording every network call's wall-clock times and its compute pass's GPU timestamps (measurement only:
   * the timestamps travel back in the call's own readback, so no extra wait is added). Needs \`timestamp-query\`.
   */
  startTrace(): void {
    if (!this.#timestamps) throw new Error('this device has no timestamp-query');
    this.#trace = [];
  }

  /** Stop recording, and return the calls recorded since {@link startTrace}. */
  stopTrace(): CallTrace[] {
    const t = this.#trace ?? [];
    this.#trace = null;
    return t;
  }
  /** The GEMM v2 shape the plan uses (the option, or the device's default). */
  get gemmConfig(): GemmConfig {
    return this.#gemmConfig;
  }
  #winoGemmMma: GemmMmaConfig | null = null;
  /** The matrix GEMM's shape when the Winograd GEMMs run on matrix hardware (\`winoGemm: 'mma'\`), otherwise null. */
  get winoGemmMma(): GemmMmaConfig | null {
    return this.#winoGemmMma;
  }
  #matrix = false;
  /** Whether the plan runs its Winograd GEMMs and 1×1 convolutions on matrix hardware where they fit (option \`matrix\`). */
  get matrix(): boolean {
    return this.#matrix;
  }
  readonly #matrixUse: Record<string, { gemms: number; matrix: number; byRange: number[] }> = {};
  /**
   * For each GEMM kind ('winoGemm', 'conv1x1'): how many GEMMs the plan has, how many run on matrix hardware (at every
   * batch size), and for each range of \`MATRIX_GEMM_BY_BATCH\` how many of those use that range's own shape (the
   * others use a smaller one that fits).
   */
  get matrixUse(): Readonly<Record<string, { gemms: number; matrix: number; byRange: readonly number[] }>> {
    return this.#matrixUse;
  }
  /** Tensors with room after them for the matrix GEMM's reads past N (\`GemmMmaConfig.overreadN\`). */
  readonly #padded = new Set<GPUBuffer>();
  #winoIn: 'v1' | 'v2' | 'v3' = 'v3';
  #bnActVersion: 'v1' | 'v2' | 'v3' = 'v3';
  #winoOut: 'v1' | 'v2' | 'v3' = 'v3';
  /** The Winograd input and output transforms the plan uses. */
  get winoTransforms(): { in: 'v1' | 'v2' | 'v3'; out: 'v1' | 'v2' | 'v3' } {
    return { in: this.#winoIn, out: this.#winoOut };
  }
  #winograd = true;
  #timestamps = false;
  #fuse = true;
  #wino?: { V: GPUBuffer; M: GPUBuffer; tilesX: number; tilesPerBoard: number; tileStride: number };
  #dummy!: GPUBuffer;
  #destroyed = false;

  private constructor(device: GPUDevice, model: ModelDesc, xSize: number, ySize: number, maxBatch: number, maxInFlight: number) {
    this.device = device;
    this.maxInFlight = maxInFlight;
    this.model = model;
    this.xSize = xSize;
    this.ySize = ySize;
    this.maxBatch = maxBatch;
    this.#area = xSize * ySize;
  }

  /**
   * Upload a model and build its plan.
   * @throws Error if WebGPU reports an error.
   */
  static async create(engine: EngineDevice, model: ModelDesc, options: GpuNetworkOptions = {}): Promise<GpuNetwork> {
    const maxInFlight = options.maxInFlight ?? 2;
    if (!Number.isInteger(maxInFlight) || maxInFlight < 1) throw new Error(`maxInFlight must be a whole number ≥ 1, not ${maxInFlight}`);
    const net = new GpuNetwork(engine.device, model, options.xSize ?? 19, options.ySize ?? 19, options.maxBatch ?? 1, maxInFlight);
    net.#winograd = options.winograd ?? true;
    net.#timestamps = engine.features.has('timestamp-query');
    net.#elem = options.precision ?? (engine.features.has('shader-f16') ? 'f16' : 'f32');
    net.#gemm = options.gemm ?? defaultGemm(engine.adapterInfo.vendor);
    net.#gemmConfig = options.gemmConfig ?? defaultGemmConfig(engine.adapterInfo.vendor, net.#elem);
    net.#gemmV3Config = options.gemmV3Config ?? GEMM_V3_DEFAULT;
    net.#gemmV3ByBatch = net.#gemm === 'v3' && options.gemmV3Config === undefined;
    net.#winoIn = options.winoIn ?? options.winoTransforms ?? 'v3';
    net.#bnActVersion = options.bnAct ?? 'v3';
    net.#winoOut = options.winoOut ?? options.winoTransforms ?? 'v3';
    if (net.#gemmConfig.arith !== 'f32' && !engine.features.has('shader-f16')) throw new Error(`gemmConfig.arith '${net.#gemmConfig.arith}' needs the device feature shader-f16`);
    if (net.#elem === 'f16' && !engine.features.has('shader-f16')) throw new Error("precision 'f16' needs the device feature shader-f16");
    if (options.winoGemm === 'mma') {
      const has = engine.subgroupMatrixConfigs.some((c) => c.componentType === 'f16' && c.resultComponentType === 'f32' && c.M === 16 && c.N === 16 && c.K === 16);
      if (!has) throw new Error("winoGemm 'mma' needs subgroup matrices with an f16 → f32 16 × 16 × 16 shape");
      if (net.#elem !== 'f16') throw new Error("winoGemm 'mma' needs precision 'f16'");
      net.#winoGemmMma = { ...(options.winoGemmMmaConfig ?? { fm: 2, fn: 1, direct: true }), ta: true };
    }
    net.#matrix = (options.matrix ?? 'auto') === 'auto' && net.#elem === 'f16' && net.#gemm !== 'v1' &&
      engine.subgroupMatrixConfigs.some((c) => c.componentType === 'f16' && c.resultComponentType === 'f32' && c.M === 16 && c.N === 16 && c.K === 16);
    const scale8 = (options.scale8 ?? net.#elem === 'f16') && scale8Applies(model);
    net.#desc = scale8 ? applyScale8(model) : model;
    net.#outputFactor = scale8 ? 8 : 1;
    net.#fuse = options.fuse ?? true;
    const { device } = net;
    device.pushErrorScope('validation');
    device.pushErrorScope('out-of-memory');
    await net.#build();
    const oom = await device.popErrorScope();
    const invalid = await device.popErrorScope();
    if (oom || invalid) {
      net.destroy();
      throw new Error(`WebGPU error while building the network: ${(oom ?? invalid)!.message}`);
    }
    return net;
  }

  // ------------------------------------------------------------------ building

  #buffer(count: number, usage = STORAGE, elem: Elem = 'f32'): GPUBuffer {
    const bytes = count * (elem === 'f16' ? 2 : 4);
    const b = this.device.createBuffer({ size: Math.max(16, Math.ceil(bytes / 16) * 16), usage });
    this.#owned.push(b);
    this.#elems.set(b, elem);
    return b;
  }

  /**
   * A large tensor, in the plan's storage precision. With matrix hardware, 256 elements follow it, which the matrix
   * GEMM may read (never use) when its last tile runs past the end of a row (\`GemmMmaConfig.overreadN\`).
   */
  #tensor(count: number): GPUBuffer {
    if (!this.#matrix) return this.#buffer(count, STORAGE, this.#elem);
    const b = this.#buffer(count + 256, STORAGE, this.#elem);
    this.#padded.add(b);
    return b;
  }

  /**
   * Push a GEMM (GEMM v2's bindings and parameters) as the plan's \`gemm\` kernel (GEMM v3 in each shape of
   * \`GEMM_V3_BY_BATCH\`, unless one shape was asked for), and with matrix hardware also as
   * \`GEMM_MMA\` for each batch range of \`MATRIX_GEMM_BY_BATCH\` whose shape fits; each batch size then runs exactly
   * one of them. \`grid(tm, tn, n)\` gives the workgroups for a tile.
   */
  #gemmSpecs(
    kind: string,
    A: GPUBuffer,
    B: GPUBuffer,
    C: GPUBuffer,
    M: number,
    K: number,
    buffers: GPUBuffer[],
    grid: (tm: number, tn: number, n: number) => [number, number, number],
    work: (n: number) => { flops: number; bytes: number },
  ): void {
    const kernels = this.#gemmKernels(this.#elemOf(A), this.#elemOf(B), this.#elemOf(C));
    const matrix = this.#matrix && this.#elemOf(A) === 'f16' && this.#elemOf(B) === 'f16' && this.#padded.has(B);
    const ranges: { lo: number; hi: number; code: string; tm: number; tn: number }[] = [];
    const use = (this.#matrixUse[kind] ??= { gemms: 0, matrix: 0, byRange: MATRIX_GEMM_BY_BATCH.map(() => 0) });
    use.gemms++;
    // Each range's shape, or where it doesn't fit, the first earlier (smaller) shape that does. A GEMM runs on matrix
    // hardware at every batch size or at none, so a position's result doesn't depend on which kernel family its call's
    // batch size picked.
    const fits = MATRIX_GEMM_BY_BATCH.map(({ config }, i) =>
      matrixGemmFits(config, M, K) ? config : MATRIX_GEMM_BY_BATCH.slice(0, i).reverse().find((r) => matrixGemmFits(r.config, M, K))?.config);
    let lo = 1;
    if (matrix && fits.every((c) => c !== undefined))
      MATRIX_GEMM_BY_BATCH.forEach(({ maxBatch }, i) => {
        const config = fits[i]!;
        ranges.push({ lo, hi: maxBatch, code: GEMM_MMA(this.#elemOf(A), this.#elemOf(B), this.#elemOf(C), config), ...gemmMmaTile(config) });
        if (config === MATRIX_GEMM_BY_BATCH[i]!.config) use.byRange[i]!++;
        lo = maxBatch + 1;
      });
    if (ranges.length) use.matrix++;
    const onMatrix = (n: number) => ranges.some((r) => n >= r.lo && n <= r.hi);
    for (const k of kernels) {
      const always = !ranges.length && k.lo === 1 && k.hi === Infinity;
      this.#specs.push({ kind, code: k.code, buffers, workgroups: (n) => grid(k.tm, k.tn, n), work, ...(always ? {} : { when: (n: number) => n >= k.lo && n <= k.hi && !onMatrix(n) }) });
    }
    for (const r of ranges)
      this.#specs.push({ kind, code: r.code, buffers, workgroups: (n) => grid(r.tm, r.tn, n), work, when: (n) => n >= r.lo && n <= r.hi });
  }

  #upload(data: Float32Array, elem: Elem = 'f32'): GPUBuffer {
    const b = this.#buffer(data.length, BufferUsage.STORAGE | BufferUsage.COPY_DST, elem);
    this.device.queue.writeBuffer(b, 0, elem === 'f16' ? toFloat16Array(data) : data);
    return b;
  }

  #elemOf(buffer: GPUBuffer): Elem {
    return this.#elems.get(buffer) ?? 'f32';
  }

  /** Bytes per element of a buffer. */
  #eb(buffer: GPUBuffer): number {
    return this.#elemOf(buffer) === 'f16' ? 2 : 4;
  }

  #uniform(values: readonly number[]): GPUBuffer {
    const u = new Uint32Array(Math.ceil(values.length / 4) * 4);
    u.set(values);
    const b = this.#buffer(u.length, BufferUsage.UNIFORM | BufferUsage.COPY_DST);
    this.device.queue.writeBuffer(b, 0, u);
    return b;
  }

  #bind(pipeline: GPUComputePipeline, buffers: GPUBuffer[]): GPUBindGroup {
    return this.device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
  }

  /** Compile every distinct shader the plan uses, then bind each op. */
  async #compile(): Promise<void> {
    const { device } = this;
    const pipelines = new Map<string, Promise<GPUComputePipeline>>();
    for (const spec of this.#specs) {
      if (!pipelines.has(spec.code)) {
        const module = device.createShaderModule({ code: spec.code });
        pipelines.set(
          spec.code,
          device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } }).catch(async (e: unknown) => {
            const info = await module.getCompilationInfo();
            const messages = info.messages.map((m) => `${m.type} at ${m.lineNum}:${m.linePos}: ${m.message}`).join('; ');
            throw new Error(`${spec.kind} shader failed to compile: ${messages || String(e)}`);
          }),
        );
      }
    }
    for (const spec of this.#specs) {
      const pipeline = await pipelines.get(spec.code)!;
      this.#ops.push({ kind: spec.kind, pipeline, bindGroup: this.#bind(pipeline, spec.buffers), workgroups: spec.workgroups, work: spec.work, ...(spec.when ? { when: spec.when } : {}) });
    }
  }

  async #build(): Promise<void> {
    const model = this.#desc;

    const B = this.maxBatch;
    const area = this.#area;
    const C = maxChannels(model);
    this.#dummy = this.#buffer(4);
    this.#dyn = this.#buffer(4, BufferUsage.UNIFORM | BufferUsage.COPY_DST);
    this.#input = this.#buffer(B * model.numInputChannels * area);
    const encoder = model.trunk.sgfMetadataEncoder;
    const gStride = globalStride(model);
    this.#global = this.#buffer(B * gStride);
    if (encoder) this.#meta = this.#buffer(B * encoder.numInputMetaChannels);

    const t = model.trunk;
    const trunk = this.#tensor(B * t.trunkNumChannels * area);
    const inner = Array.from({ length: nestingDepth(t.blocks) }, () => this.#tensor(B * C * area));
    const s = {
      a: this.#tensor(B * C * area),
      m: this.#tensor(B * C * area),
      b: this.#tensor(B * C * area),
      g: this.#tensor(B * C * area),
      pooled: this.#buffer(B * 3 * C),
      vec: this.#buffer(B * C),
      vec2: this.#buffer(B * C),
    };
    if (this.#winograd) {
      const tilesX = Math.ceil(this.xSize / 4);
      const tilesPerBoard = tilesX * Math.ceil(this.ySize / 4);
      const tileStride = B * tilesPerBoard;
      this.#wino = { V: this.#tensor(36 * C * tileStride), M: this.#tensor(36 * C * tileStride), tilesX, tilesPerBoard, tileStride };
    }

    // Trunk. KataGo's metadata encoder (two hidden layers, then a matrix multiply added to the trunk as the global inputs'
    // is): its second layer is written after each position's global inputs, and the two last matrix multiplies run as one.
    if (encoder && this.#meta) {
      const h1 = encoder.mul1.outChannels;
      this.#matvec(encoder.mul1, this.#meta, encoder.numInputMetaChannels, s.vec2, h1, 0, encoder.bias1, encoder.act1.activation);
      this.#matvec(encoder.mul2, s.vec2, h1, this.#global, gStride, model.numInputGlobalChannels, encoder.bias2, encoder.act2.activation);
      const both: MatMulLayer = {
        name: `${t.initialMatMul.name}+${encoder.mul3.name}`,
        inChannels: gStride,
        outChannels: t.trunkNumChannels,
        weights: concatFloat32(t.initialMatMul.weights, encoder.mul3.weights),
      };
      this.#matvec(both, this.#global, gStride, s.vec, t.trunkNumChannels, 0);
    } else {
      this.#matvec(t.initialMatMul, this.#global, model.numInputGlobalChannels, s.vec, t.trunkNumChannels, 0);
    }
    this.#conv(t.initialConv, this.#input, trunk, { nbias: s.vec });
    const block = (blk: Block, target: GPUBuffer, depth: number): void => {
      switch (blk.kind) {
        case 'ordinary':
          this.#bnActConv(blk.preBN, blk.preActivation.activation, target, blk.regularConv, s.m, s.a);
          this.#bnActConv(blk.midBN, blk.midActivation.activation, s.m, blk.finalConv, target, s.b, { accumulate: true });
          return;
        case 'gpool':
          if (this.#fusesInto(blk.regularConv) && this.#fusesInto(blk.gpoolConv)) {
            this.#bnActConv(blk.preBN, blk.preActivation.activation, target, blk.regularConv, s.m, s.a);
            this.#bnActConv(blk.preBN, blk.preActivation.activation, target, blk.gpoolConv, s.g, s.a);
          } else {
            // Both convolutions read the same normalised input: compute it once.
            this.#bnAct(blk.preBN, blk.preActivation.activation, target, s.a);
            this.#conv(blk.regularConv, s.a, s.m);
            this.#conv(blk.gpoolConv, s.a, s.g);
          }
          this.#bnAct(blk.gpoolBN, blk.gpoolActivation.activation, s.g, s.b);
          this.#gpool(s.b, blk.gpoolConv.outChannels, s.pooled, 0);
          this.#matvec(blk.gpoolToBiasMul, s.pooled, 3 * blk.gpoolConv.outChannels, s.vec, blk.regularConv.outChannels, 0);
          this.#bnActConv(blk.midBN, blk.midActivation.activation, s.m, blk.finalConv, target, s.b, { accumulate: true, pre: s.vec });
          return;
        case 'transformer_attention': {
          // KataGo's OpenCL TransformerAttentionBlock::apply. Its residual add is unmasked, as here: the output
          // projection has no bias, and the attention output is 0 off the board.
          const unsupported = unsupportedAttention(blk);
          if (unsupported) throw new Error(`${blk.name}: ${unsupported}`);
          this.#rmsNorm(blk.preLN, target, s.a);
          this.#pointMatMul(blk.qProj, s.a, s.m);
          this.#pointMatMul(blk.kProj, s.a, s.b);
          this.#pointMatMul(blk.vProj, s.a, s.g);
          const tables = this.#ropeTables(blk);
          this.#rope(s.m, blk.numHeads, blk, tables);
          this.#rope(s.b, blk.numKVHeads, blk, tables);
          this.#attention(blk, s.m, s.b, s.g, s.a);
          this.#pointMatMul(blk.outProj, s.a, target, { accumulate: true });
          return;
        }
        case 'transformer_ffn':
          // KataGo's OpenCL TransformerFFNBlock::apply (SwiGLU only, as there).
          if (!blk.linearGate) throw new Error(`${blk.name}: transformer feed-forward blocks without SwiGLU are not supported (as in KataGo's OpenCL backend)`);
          this.#rmsNorm(blk.preLN, target, s.a);
          this.#pointMatMul(blk.linear1, s.a, s.m);
          this.#pointMatMul(blk.linearGate, s.a, s.b);
          this.#swiglu(s.m, s.b, blk.ffnChannels);
          this.#pointMatMul(blk.linear2, s.m, target, { accumulate: true });
          return;
        case 'nested_bottleneck': {
          const mid = inner[depth]!;
          this.#bnAct(blk.preBN, blk.preActivation.activation, target, s.a);
          this.#conv(blk.preConv, s.a, mid);
          for (const b of blk.blocks) block(b, mid, depth + 1);
          this.#bnAct(blk.postBN, blk.postActivation.activation, mid, s.b);
          this.#conv(blk.postConv, s.b, target, { accumulate: true });
          return;
        }
      }
    };
    for (const b of t.blocks) block(b, trunk, 0);
    const tip = s.a;
    this.#bnAct(t.trunkTipBN, t.trunkTipActivation.activation, trunk, tip);

    // Policy head.
    const p = model.policyHead;
    const g1C = p.g1Conv.outChannels;
    const policy = this.#buffer(B * p.policyOutChannels * area);
    const pass = this.#buffer(B * p.policyOutChannels);
    this.#conv(p.p1Conv, tip, s.m);
    this.#conv(p.g1Conv, tip, s.g);
    this.#bnAct(p.g1BN, p.g1Activation.activation, s.g, s.b);
    this.#gpool(s.b, g1C, s.pooled, 0);
    this.#matvec(p.gpoolToBiasMul, s.pooled, 3 * g1C, s.vec, p.p1Conv.outChannels, 0);
    this.#bnAct(p.p1BN, p.p1Activation.activation, s.m, s.b, s.vec);
    this.#conv(p.p2Conv, s.b, policy);
    if (p.gpoolToPassMul2 && p.gpoolToPassBias && p.passActivation) {
      const hidden = p.gpoolToPassMul.outChannels;
      this.#matvec(p.gpoolToPassMul, s.pooled, 3 * g1C, s.vec2, hidden, 0, p.gpoolToPassBias, p.passActivation.activation);
      this.#matvec(p.gpoolToPassMul2, s.vec2, hidden, pass, p.policyOutChannels, 0);
    } else {
      this.#matvec(p.gpoolToPassMul, s.pooled, 3 * g1C, pass, p.policyOutChannels, 0);
    }

    // Value head.
    const v = model.valueHead;
    const v1C = v.v1Conv.outChannels;
    const value = this.#buffer(B * v.v3Mul.outChannels);
    const scoreValue = this.#buffer(B * v.sv3Mul.outChannels);
    const ownership = this.#buffer(B * v.vOwnershipConv.outChannels * area);
    this.#conv(v.v1Conv, tip, s.g);
    this.#bnAct(v.v1BN, v.v1Activation.activation, s.g, s.b);
    this.#gpool(s.b, v1C, s.pooled, 1);
    this.#matvec(v.v2Mul, s.pooled, 3 * v1C, s.vec, v.v2Mul.outChannels, 0, v.v2Bias, v.v2Activation.activation);
    this.#matvec(v.v3Mul, s.vec, v.v2Mul.outChannels, value, v.v3Mul.outChannels, 0, v.v3Bias);
    this.#matvec(v.sv3Mul, s.vec, v.v2Mul.outChannels, scoreValue, v.sv3Mul.outChannels, 0, v.sv3Bias);
    this.#conv(v.vOwnershipConv, s.b, ownership);

    // One staging buffer for every output, read back in one map.
    const regions: [OutputRegion['name'], GPUBuffer, number][] = [
      ['policy', policy, p.policyOutChannels * area],
      ['pass', pass, p.policyOutChannels],
      ['value', value, v.v3Mul.outChannels],
      ['scoreValue', scoreValue, v.sv3Mul.outChannels],
      ['ownership', ownership, v.vOwnershipConv.outChannels * area],
    ];
    let offset = 0;
    for (const [name, buffer, perBatch] of regions) {
      this.#outputs.push({ name, buffer, perBatch, stagingOffset: offset });
      offset += B * perBatch;
    }
    this.#stagingFloats = offset;
    // 4 floats more than the outputs: room for a traced call's two GPU timestamps (startTrace).
    for (let i = 0; i < this.maxInFlight; i++) this.#stagings.push(this.#buffer(offset + 4, BufferUsage.MAP_READ | BufferUsage.COPY_DST));
    await this.#compile();
  }

  #conv(layer: ConvLayer, input: GPUBuffer, output: GPUBuffer, opts: { accumulate?: boolean; nbias?: GPUBuffer; kxoc?: Float32Array } = {}): void {
    if (this.#winogradEligible(layer)) {
      this.#winogradConv(layer, input, output, opts);
      return;
    }
    if (this.#gemm !== 'v1' && layer.convYSize === 1 && layer.convXSize === 1) {
      this.#conv1x1(layer, input, output, opts);
      return;
    }
    const K = layer.inChannels * layer.convYSize * layer.convXSize;
    const flags = (opts.accumulate ? 1 : 0) | (opts.nbias ? 2 : 0);
    const params = this.#uniform([
      layer.inChannels, layer.outChannels, layer.convYSize, layer.convXSize,
      layer.dilationY, layer.dilationX, this.xSize, this.ySize,
      K, flags, 0, 0,
    ]);
    const weights = this.#upload(opts.kxoc ?? convWeightsKxOc(layer), this.#elem);
    const area = this.#area;
    this.#specs.push({
      kind: 'conv',
      code: CONV(this.#elemOf(input), this.#elem, this.#elemOf(output)),
      buffers: [params, this.#dyn, input, weights, output, opts.nbias ?? this.#dummy],
      workgroups: (n) => [Math.ceil((n * area) / CONV_TILE_N), Math.ceil(layer.outChannels / CONV_TILE_M)],
      work: (n) => ({
        flops: 2 * n * area * layer.outChannels * K,
        bytes: n * layer.inChannels * area * this.#eb(input) + K * layer.outChannels * this.#eb(weights) +
          n * layer.outChannels * area * this.#eb(output) * (opts.accumulate ? 2 : 1),
      }),
    });
  }

  /** A 1×1 convolution as GEMM v2, one GEMM per batch position: out[oc][p] = Σ_ic w[ic][oc] · in[ic][p]. */
  #conv1x1(layer: ConvLayer, input: GPUBuffer, output: GPUBuffer, opts: { accumulate?: boolean; nbias?: GPUBuffer; kxoc?: Float32Array }): void {
    const { inChannels: ic, outChannels: oc } = layer;
    const area = this.#area;
    const flags = (opts.accumulate ? 1 : 0) | (opts.nbias ? 2 : 0);
    const weights = this.#upload(opts.kxoc ?? convWeightsKxOc(layer), this.#elem);
    this.#gemmSpecs(
      'conv1x1', weights, input, output, oc, ic,
      [
        this.#uniform([oc, ic, area, 0, 0, oc, ic * area, area, oc * area, area, flags, oc]),
        this.#dyn, weights, input, output, opts.nbias ?? this.#dummy,
      ],
      (tm, tn, n) => [Math.ceil(area / tn), Math.ceil(oc / tm), n],
      (n) => ({
        flops: 2 * n * area * oc * ic,
        bytes: n * ic * area * this.#eb(input) + ic * oc * this.#eb(weights) + n * oc * area * this.#eb(output) * (opts.accumulate ? 2 : 1),
      }),
    );
  }

  #winogradEligible(layer: ConvLayer): boolean {
    return this.#wino !== undefined && layer.convYSize === 3 && layer.convXSize === 3 && layer.dilationY === 1 && layer.dilationX === 1;
  }

  #fusesInto(layer: ConvLayer): boolean {
    return this.#fuse && this.#winogradEligible(layer);
  }

  /**
   * Batch norm + activation + mask, then a convolution. A Winograd convolution applies the batch norm itself in its
   * input transform; otherwise the normalised tensor goes through `scratch`.
   */
  #bnActConv(
    bn: BatchNormLayer,
    activation: Activation,
    input: GPUBuffer,
    layer: ConvLayer,
    output: GPUBuffer,
    scratch: GPUBuffer,
    opts: { accumulate?: boolean; pre?: GPUBuffer } = {},
  ): void {
    const conv = { accumulate: opts.accumulate ?? false };
    if (this.#fusesInto(layer)) {
      this.#winogradConv(layer, input, output, conv, { bn, activation, ...(opts.pre ? { pre: opts.pre } : {}) });
      return;
    }
    this.#bnAct(bn, activation, input, scratch, opts.pre);
    this.#conv(layer, scratch, output, conv);
  }

  #winogradConv(
    layer: ConvLayer,
    input: GPUBuffer,
    output: GPUBuffer,
    opts: { accumulate?: boolean; nbias?: GPUBuffer },
    fused?: { bn: BatchNormLayer; activation: Activation; pre?: GPUBuffer },
  ): void {
    const { V, M, tilesX, tilesPerBoard, tileStride } = this.#wino!;
    const { inChannels: ic, outChannels: oc } = layer;
    const inFlags = fused ? 1 | (fused.pre ? 2 : 0) : 0;
    const act = fused ? ACT[fused.activation] : 0;
    this.#specs.push({
      kind: 'winoIn',
      code: this.#winoIn === 'v1'
        ? WINO_IN(this.#elemOf(input), this.#elemOf(V))
        : WINO_IN_V2(this.#elemOf(input), this.#elemOf(V), this.xSize, this.ySize, this.#winoIn === 'v3' ? WINO_IN_V3 : {}),
      buffers: [
        this.#uniform([ic, this.xSize, this.ySize, tilesX, tilesPerBoard, tileStride, inFlags, act, this.#desc.numInputChannels * this.#area, 0, 0, 0]),
        this.#dyn, input, V,
        fused ? this.#upload(mergedScaleBias(fused.bn)) : this.#dummy,
        fused?.pre ?? this.#dummy,
        this.#input,
      ],
      workgroups: this.#winoIn === 'v1'
        ? (n) => [Math.ceil((n * tilesPerBoard) / 64), ic]
        : (n) => [Math.ceil(ic / winoTransformChannels('in', this.xSize, this.ySize)), n],
      work: (n) => ({
        flops: n * tilesPerBoard * ic * 2 * (2 * 6 * 6 * 6),
        bytes: n * ic * this.#area * this.#eb(input) + 36 * ic * n * tilesPerBoard * this.#eb(V),
      }),
    });
    const mma = this.#winoGemmMma;
    if (mma) {
      // M[e][oc][t] = Σ_ic U[e][oc][ic] · V[e][ic][t] on matrix hardware, with U stored transposed ([e][oc][ic]).
      const u = winogradWeights(layer.weights, ic, oc);
      const ut = new Float32Array(u.length);
      for (let e = 0; e < 36; e++)
        for (let i = 0; i < ic; i++) for (let o = 0; o < oc; o++) ut[e * ic * oc + o * ic + i] = u[e * ic * oc + i * oc + o]!;
      const Ut = this.#upload(ut, this.#elem);
      const tile = gemmMmaTile(mma);
      this.#specs.push({
        kind: 'winoGemm',
        code: GEMM_MMA(this.#elemOf(Ut), this.#elemOf(V), this.#elemOf(M), mma),
        buffers: [
          this.#uniform([oc, ic, 0, tilesPerBoard, ic * oc, ic, ic * tileStride, tileStride, oc * tileStride, tileStride, 0, 0]),
          this.#dyn, Ut, V, M, this.#dummy,
        ],
        workgroups: (n) => [Math.ceil((n * tilesPerBoard) / tile.tn), Math.ceil(oc / tile.tm), 36],
        work: (n: number) => ({
          flops: 2 * 36 * oc * ic * n * tilesPerBoard,
          bytes: 36 * ic * oc * this.#eb(Ut) + 36 * ic * n * tilesPerBoard * this.#eb(V) + 36 * oc * n * tilesPerBoard * this.#eb(M),
        }),
      });
    } else if (this.#gemm !== 'v1') {
      const U = this.#upload(winogradWeights(layer.weights, ic, oc), this.#elem);
      // M[e][oc][t] = Σ_ic U[e][ic][oc] · V[e][ic][t], as GEMM v2 or v3 with z = e.
      this.#gemmSpecs(
        'winoGemm', U, V, M, oc, ic,
        [
          this.#uniform([oc, ic, 0, tilesPerBoard, ic * oc, oc, ic * tileStride, tileStride, oc * tileStride, tileStride, 0, 0]),
          this.#dyn, U, V, M, this.#dummy,
        ],
        (tm, tn, n) => [Math.ceil((n * tilesPerBoard) / tn), Math.ceil(oc / tm), 36],
        (n: number) => ({
          flops: 2 * 36 * oc * ic * n * tilesPerBoard,
          bytes: 36 * ic * oc * this.#eb(U) + 36 * ic * n * tilesPerBoard * this.#eb(V) + 36 * oc * n * tilesPerBoard * this.#eb(M),
        }),
      );
    } else {
      const U = this.#upload(winogradWeights(layer.weights, ic, oc), this.#elem);
      this.#specs.push({
        kind: 'winoGemm',
        code: WINO_GEMM(this.#elemOf(U), this.#elemOf(V), this.#elemOf(M)),
        buffers: [this.#uniform([ic, oc, tilesPerBoard, tileStride]), this.#dyn, U, V, M],
        workgroups: (n) => [Math.ceil((n * tilesPerBoard) / 64), Math.ceil(oc / 64), 36],
        work: (n: number) => ({
          flops: 2 * 36 * oc * ic * n * tilesPerBoard,
          bytes: 36 * ic * oc * this.#eb(U) + 36 * ic * n * tilesPerBoard * this.#eb(V) + 36 * oc * n * tilesPerBoard * this.#eb(M),
        }),
      });
    }
    const flags = (opts.accumulate ? 1 : 0) | (opts.nbias ? 2 : 0);
    this.#specs.push({
      kind: 'winoOut',
      code: this.#winoOut === 'v1'
        ? WINO_OUT(this.#elemOf(M), this.#elemOf(output))
        : WINO_OUT_V2(this.#elemOf(M), this.#elemOf(output), this.xSize, this.ySize, this.#winoOut === 'v3' ? WINO_OUT_V3 : {}),
      buffers: [
        this.#uniform([oc, this.xSize, this.ySize, tilesX, tilesPerBoard, tileStride, flags, 0]),
        this.#dyn, M, output, opts.nbias ?? this.#dummy,
      ],
      workgroups: this.#winoOut === 'v1'
        ? (n) => [Math.ceil((n * tilesPerBoard) / 64), oc]
        : this.#winoOut === 'v3'
          ? (n) => [Math.ceil(oc / WINO_OUT_V3.cpw!), Math.ceil(n / WINO_OUT_V3.bpw!)]
          : (n) => [Math.ceil(oc / winoTransformChannels('out', this.xSize, this.ySize)), n],
      work: (n) => ({
        flops: n * tilesPerBoard * oc * 2 * (4 * 6 * 6 + 4 * 4 * 6),
        bytes: 36 * oc * n * tilesPerBoard * this.#eb(M) + n * oc * this.#area * this.#eb(output) * (opts.accumulate ? 2 : 1),
      }),
    });
  }

  /**
   * A transformer matmul at every point, KataGo's TransformerMatMulLayer: a 1×1 convolution on the same kernels. Its
   * weights are already [ic][oc], the GEMM's layout.
   */
  #pointMatMul(layer: MatMulLayer, input: GPUBuffer, output: GPUBuffer, opts: { accumulate?: boolean } = {}): void {
    const conv: ConvLayer = {
      name: layer.name, convYSize: 1, convXSize: 1, inChannels: layer.inChannels, outChannels: layer.outChannels,
      dilationY: 1, dilationX: 1, weights: layer.weights,
    };
    this.#conv(conv, input, output, { ...opts, kxoc: layer.weights });
  }

  #rmsNorm(layer: TransformerRMSNorm, input: GPUBuffer, output: GPUBuffer): void {
    const C = layer.numChannels;
    const area = this.#area;
    const epsilonBits = new Uint32Array(new Float32Array([layer.epsilon]).buffer)[0]!;
    this.#specs.push({
      kind: 'rmsNorm',
      code: RMS_NORM(this.#elemOf(input), this.#elemOf(output)),
      buffers: [this.#uniform([C, area, this.#desc.numInputChannels * area, epsilonBits]), this.#dyn, input, this.#upload(layer.weight), output, this.#input],
      workgroups: (n) => [area, n],
      work: (n) => ({ flops: 4 * n * C * area, bytes: n * C * area * (2 * this.#eb(input) + this.#eb(output)) }),
    });
  }

  /**
   * KataGo `TransformerAttentionDesc::computeRopeCosSin` for learnable RoPE, at the plan's board size: the angle
   * x · freqX + y · freqY of each pair of each key/value head at each point, as cos and sin tables [kvHead][pair][area].
   */
  #ropeTables(block: TransformerAttentionBlock): { cos: GPUBuffer; sin: GPUBuffer } {
    const area = this.#area;
    const tables = block.numKVHeads * (block.qHeadDim / 2);
    const cos = new Float32Array(tables * area);
    const sin = new Float32Array(tables * area);
    const f = Math.fround;
    for (let t = 0; t < tables; t++) {
      const freqX = block.ropeFreqs[t * 2]!;
      const freqY = block.ropeFreqs[t * 2 + 1]!;
      for (let y = 0; y < this.ySize; y++)
        for (let x = 0; x < this.xSize; x++) {
          const angle = f(f(x * freqX) + f(y * freqY));
          cos[t * area + y * this.xSize + x] = Math.cos(angle);
          sin[t * area + y * this.xSize + x] = Math.sin(angle);
        }
    }
    return { cos: this.#upload(cos), sin: this.#upload(sin) };
  }

  #rope(data: GPUBuffer, heads: number, block: TransformerAttentionBlock, tables: { cos: GPUBuffer; sin: GPUBuffer }): void {
    const area = this.#area;
    const pairs = block.qHeadDim / 2;
    this.#specs.push({
      kind: 'rope',
      code: ROPE(this.#elemOf(data)),
      buffers: [this.#uniform([heads, block.numKVHeads, block.qHeadDim, area]), this.#dyn, data, tables.cos, tables.sin],
      workgroups: (n) => [Math.ceil(area / 64), pairs, n * heads],
      work: (n) => ({ flops: 6 * n * heads * pairs * area, bytes: 2 * n * heads * block.qHeadDim * area * this.#eb(data) + 2 * block.numKVHeads * pairs * area * 4 }),
    });
  }

  #attention(block: TransformerAttentionBlock, q: GPUBuffer, k: GPUBuffer, v: GPUBuffer, output: GPUBuffer): void {
    const area = this.#area;
    const { numHeads, numKVHeads, qHeadDim, vHeadDim } = block;
    const elem = this.#elemOf(q);
    if (this.#elemOf(k) !== elem || this.#elemOf(v) !== elem || this.#elemOf(output) !== elem) throw new Error('attention: Q, K, V and its output must share a storage type');
    const scaleBits = new Uint32Array(new Float32Array([1 / Math.sqrt(qHeadDim)]).buffer)[0]!;
    this.#specs.push({
      kind: 'attention',
      code: ATTENTION(elem, qHeadDim, vHeadDim),
      buffers: [this.#uniform([area, numHeads, numKVHeads, this.#desc.numInputChannels * area, scaleBits, 0, 0, 0]), this.#dyn, q, k, v, output, this.#input],
      workgroups: (n) => [Math.ceil(area / 32), n * numHeads],
      work: (n) => ({
        flops: 2 * n * numHeads * area * area * (qHeadDim + vHeadDim),
        bytes: n * area * (numHeads * (qHeadDim + vHeadDim) + numKVHeads * (qHeadDim + vHeadDim)) * this.#eb(q),
      }),
    });
  }

  #swiglu(a: GPUBuffer, gate: GPUBuffer, channels: number): void {
    const perBatch = channels * this.#area;
    this.#specs.push({
      kind: 'swiglu',
      code: SWIGLU(this.#elemOf(a)),
      buffers: [this.#uniform([perBatch, 0, 0, 0]), this.#dyn, a, gate],
      workgroups: (n) => splitGroups(Math.ceil((n * perBatch) / 256)),
      work: (n) => ({ flops: 4 * n * perBatch, bytes: n * perBatch * (2 * this.#eb(a) + this.#eb(gate)) }),
    });
  }

  #bnAct(bn: BatchNormLayer, activation: Activation, input: GPUBuffer, output: GPUBuffer, pre?: GPUBuffer): void {
    const C = bn.numChannels;
    const area = this.#area;
    const params = this.#uniform([C, area, pre ? 1 : 0, ACT[activation], this.#desc.numInputChannels * area, 0, 0, 0]);
    const sb = mergedScaleBias(bn);
    const per = this.#bnActVersion === 'v3' ? 8 : this.#bnActVersion === 'v2' ? 4 : 1;
    const v2 = per > 1 && C % per === 0;
    this.#specs.push({
      kind: 'bnAct',
      code: v2 ? BN_ACT_V2(this.#elemOf(input), this.#elemOf(output), per as 4 | 8) : BN_ACT(this.#elemOf(input), this.#elemOf(output)),
      buffers: [params, this.#dyn, input, this.#upload(sb), output, pre ?? this.#dummy, this.#input],
      workgroups: (n) => splitGroups(Math.ceil((n * C * area) / (256 * (v2 ? per : 1)))),
      work: (n) => ({ flops: 2 * n * C * area, bytes: n * C * area * (this.#eb(input) + this.#eb(output)) }),
    });
  }

  #gpool(input: GPUBuffer, channels: number, output: GPUBuffer, mode: 0 | 1): void {
    const area = this.#area;
    const params = this.#uniform([channels, area, mode, this.#desc.numInputChannels * area]);
    this.#specs.push({
      kind: 'gpool',
      code: GPOOL(this.#elemOf(input)),
      buffers: [params, this.#dyn, input, output, this.#input],
      workgroups: (n) => [channels, n],
      work: (n) => ({ flops: n * channels * area, bytes: n * channels * area * this.#eb(input) + n * 3 * channels * 4 }),
    });
  }

  #matvec(
    layer: MatMulLayer,
    input: GPUBuffer,
    inStride: number,
    output: GPUBuffer,
    outStride: number,
    outOffset: number,
    bias?: MatBiasLayer,
    activation: Activation = 'identity',
  ): void {
    const params = this.#uniform([layer.inChannels, layer.outChannels, inStride, outStride, outOffset, bias ? 1 : 0, ACT[activation], 0]);
    this.#specs.push({
      kind: 'matvec',
      code: MATVEC,
      buffers: [params, this.#dyn, input, this.#upload(layer.weights), output, bias ? this.#upload(bias.weights) : this.#dummy],
      workgroups: (n) => [Math.ceil(layer.outChannels / 64), n],
      work: (n) => ({
        flops: 2 * n * layer.inChannels * layer.outChannels,
        bytes: layer.inChannels * layer.outChannels * 4 + n * (layer.inChannels + layer.outChannels) * 4,
      }),
    });
  }

  // ---------------------------------------------------------------- evaluating

  /** The ops that run at batch n, in plan order. */
  #active(n: number): Op[] {
    return this.#ops.filter((op) => op.when === undefined || op.when(n));
  }

  /** The number of compute dispatches in one evaluation (the same at every batch size). */
  get dispatchCount(): number {
    return this.#active(1).length;
  }

  /** The least work of each dispatch at batch n, in plan order (measurement only, see {@link OpWork}). */
  opWork(n: number): OpWork[] {
    return this.#active(n).map((op) => ({ kind: op.kind, ...op.work(n) }));
  }

  /**
   * Encode the plan's dispatches for batch n into \`pass\`, leaving out the kinds in \`skip\` (measurement only: with
   * kinds left out the outputs are meaningless). It sets the batch size for work submitted after this call, so it
   * must not run while evaluations are in flight. For timing the plan, or its parts, back to back.
   */
  recordPass(pass: GPUComputePassEncoder, n: number, skip: ReadonlySet<string> = new Set()): void {
    if (n < 1 || n > this.maxBatch) throw new Error(`batch ${n} is outside 1..${this.maxBatch}`);
    this.device.queue.writeBuffer(this.#dyn, 0, new Uint32Array([n, 0, 0, 0]));
    for (const op of this.#active(n)) {
      if (skip.has(op.kind)) continue;
      pass.setPipeline(op.pipeline);
      pass.setBindGroup(0, op.bindGroup);
      const [x, y, z = 1] = op.workgroups(n);
      pass.dispatchWorkgroups(x, y, z);
    }
  }

  /** Take `count` readback buffers, waiting behind earlier callers until they're free. */
  #acquire(count: number): Promise<GPUBuffer[]> {
    if (this.#waiting.length === 0 && this.#stagings.length >= count) return Promise.resolve(this.#stagings.splice(0, count));
    return new Promise((grant) => this.#waiting.push({ count, grant }));
  }

  #release(stagings: GPUBuffer[]): void {
    this.#stagings.push(...stagings);
    while (this.#waiting.length > 0 && this.#stagings.length >= this.#waiting[0]!.count) {
      const w = this.#waiting.shift()!;
      w.grant(this.#stagings.splice(0, w.count));
    }
  }

  /**
   * Evaluate a batch of positions (at most `maxBatch`, each no larger than the plan's board). Up to `maxInFlight`
   * calls run at once, submitted in the order they're made; later calls wait their turn.
   */
  evaluate(inputs: readonly NetInput[]): Promise<RawOutputs[]> {
    return this.#acquire(1).then(async (stagings) => {
      try {
        return (await this.#evaluate(inputs, stagings[0]!)).outputs;
      } finally {
        this.#release(stagings);
      }
    });
  }

  /** Whether {@link profile} can run: the device has `timestamp-query`. */
  get canProfile(): boolean {
    return this.#timestamps;
  }

  /**
   * Evaluate a batch while timing it. Mode 'pass' times the normal plan (one compute pass) on the GPU. Mode 'ops' runs
   * every dispatch in its own compute pass to time each one; that adds pass overhead, so its wall time is not the
   * plan's.
   * @throws Error if the device has no `timestamp-query`.
   */
  profile(inputs: readonly NetInput[], mode: 'pass' | 'ops'): Promise<GpuProfile> {
    if (!this.#timestamps) throw new Error('this device has no timestamp-query');
    // A profile runs alone: it takes every readback buffer, so no other call is in flight while it's timed.
    return this.#acquire(this.maxInFlight).then(async (stagings) => {
      try {
        const t0 = performance.now();
        const { timestamps } = await this.#evaluate(inputs, stagings[0]!, mode);
        const wallMs = performance.now() - t0;
        const ts = timestamps!;
        const delta = (i: number) => Number(ts[2 * i + 1]! - ts[2 * i]!);
        const result: GpuProfile = { batch: inputs.length, wallMs };
        if (mode === 'pass') result.passNs = delta(0);
        else result.ops = this.#active(inputs.length).map((op, i) => ({ kind: op.kind, ns: delta(i) }));
        return result;
      } finally {
        this.#release(stagings);
      }
    });
  }

  /**
   * Wall-clock times of the parts of the last network call, in ms (measurement only; the call is the same either way):
   * packing the inputs, writing them to the GPU, encoding the dispatches, submitting, waiting until the outputs can be
   * read (GPU work plus the readback's latency), copying them out, and unpacking them. With other calls in flight, the
   * wait also covers the GPU finishing the calls submitted before this one.
   */
  get lastCallTiming(): CallTiming | null {
    return this.#lastCallTiming;
  }

  async #evaluate(inputs: readonly NetInput[], staging: GPUBuffer, profile?: 'pass' | 'ops'): Promise<{ outputs: RawOutputs[]; timestamps?: BigUint64Array }> {
    if (this.#destroyed) throw new Error('the network has been destroyed');
    const t0 = performance.now();
    const n = inputs.length;
    if (n === 0) return { outputs: [] };
    if (n > this.maxBatch) throw new Error(`batch of ${n} is larger than the plan's ${this.maxBatch}`);
    const { model, device, xSize, ySize } = this;
    const area = this.#area;
    const nIn = model.numInputChannels;
    const nGlobal = model.numInputGlobalChannels;
    const gStride = globalStride(model);
    const metaEncoder = model.trunk.sgfMetadataEncoder;
    const nMeta = metaEncoder?.numInputMetaChannels ?? 0;

    const spatial = new Float32Array(n * nIn * area);
    const global = new Float32Array(n * gStride);
    const meta = new Float32Array(n * nMeta);
    inputs.forEach((input, b) => {
      if (input.xSize > xSize || input.ySize > ySize) throw new Error(`a ${input.xSize}×${input.ySize} board doesn't fit the plan's ${xSize}×${ySize}`);
      if (input.spatial.length !== nIn * input.xSize * input.ySize) throw new Error('spatial input has the wrong size');
      if (input.global.length !== nGlobal) throw new Error('global input has the wrong size');
      if (metaEncoder && input.meta?.length !== nMeta) throw new Error(`${model.name} needs the ${nMeta} metadata inputs of a human profile`);
      if (!metaEncoder && input.meta) throw new Error(`${model.name} has no metadata input`);
      if (input.meta) meta.set(input.meta, b * nMeta);
      const inArea = input.xSize * input.ySize;
      for (let c = 0; c < nIn; c++) {
        for (let y = 0; y < input.ySize; y++) {
          const src = c * inArea + y * input.xSize;
          spatial.set(input.spatial.subarray(src, src + input.xSize), (b * nIn + c) * area + y * xSize);
        }
      }
      global.set(input.global, b * gStride);
    });
    const tPacked = performance.now();
    device.queue.writeBuffer(this.#input, 0, spatial);
    device.queue.writeBuffer(this.#global, 0, global);
    if (this.#meta) device.queue.writeBuffer(this.#meta, 0, meta);
    device.queue.writeBuffer(this.#dyn, 0, new Uint32Array([n, 0, 0, 0]));
    const tWritten = performance.now();

    const ops = this.#active(n);
    const encoder = device.createCommandEncoder();
    let query: { set: GPUQuerySet; resolve: GPUBuffer; read: GPUBuffer; count: number } | undefined;
    if (profile) {
      const count = profile === 'pass' ? 2 : 2 * ops.length;
      query = {
        set: device.createQuerySet({ type: 'timestamp', count }),
        resolve: device.createBuffer({ size: count * 8, usage: BufferUsage.QUERY_RESOLVE | BufferUsage.COPY_SRC }),
        read: device.createBuffer({ size: count * 8, usage: BufferUsage.MAP_READ | BufferUsage.COPY_DST }),
        count,
      };
    }
    const dispatch = (pass: ReturnType<typeof encoder.beginComputePass>, op: Op) => {
      pass.setPipeline(op.pipeline);
      pass.setBindGroup(0, op.bindGroup);
      const [x, y, z = 1] = op.workgroups(n);
      pass.dispatchWorkgroups(x, y, z);
    };
    let traceQuery: { set: GPUQuerySet; resolve: GPUBuffer } | undefined;
    if (this.#trace && !profile) {
      traceQuery = this.#traceQueries.get(staging);
      if (!traceQuery) {
        traceQuery = {
          set: device.createQuerySet({ type: 'timestamp', count: 2 }),
          resolve: device.createBuffer({ size: 16, usage: BufferUsage.QUERY_RESOLVE | BufferUsage.COPY_SRC }),
        };
        this.#traceQueries.set(staging, traceQuery);
        this.#owned.push(traceQuery.resolve);
      }
    }
    if (profile === 'ops') {
      ops.forEach((op, i) => {
        const pass = encoder.beginComputePass({ timestampWrites: { querySet: query!.set, beginningOfPassWriteIndex: 2 * i, endOfPassWriteIndex: 2 * i + 1 } });
        dispatch(pass, op);
        pass.end();
      });
    } else {
      const timed = query ?? traceQuery;
      const pass = encoder.beginComputePass(
        timed ? { timestampWrites: { querySet: timed.set, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } } : {},
      );
      for (const op of ops) dispatch(pass, op);
      pass.end();
    }
    for (const out of this.#outputs) encoder.copyBufferToBuffer(out.buffer, 0, staging, out.stagingOffset * 4, n * out.perBatch * 4);
    if (traceQuery) {
      encoder.resolveQuerySet(traceQuery.set, 0, 2, traceQuery.resolve, 0);
      encoder.copyBufferToBuffer(traceQuery.resolve, 0, staging, this.#stagingFloats * 4, 16);
    }
    if (query) {
      encoder.resolveQuerySet(query.set, 0, query.count, query.resolve, 0);
      encoder.copyBufferToBuffer(query.resolve, 0, query.read, 0, query.count * 8);
    }
    const commands = encoder.finish();
    const tEncoded = performance.now();
    device.queue.submit([commands]);
    const tSubmitted = performance.now();

    await staging.mapAsync(MapMode.READ, 0, this.#stagingFloats * 4 + (traceQuery ? 16 : 0));
    const tMapped = performance.now();
    const data = new Float32Array(staging.getMappedRange(0, this.#stagingFloats * 4).slice(0));
    const traceTs = traceQuery ? new BigUint64Array(staging.getMappedRange(this.#stagingFloats * 4, 16).slice(0)) : null;
    staging.unmap();
    // Undo scale8: every raw output came out 1/8 as large. Multiplying by 8 is exact in f32.
    if (this.#outputFactor !== 1) for (let i = 0; i < data.length; i++) data[i]! *= this.#outputFactor;
    const tRead = performance.now();
    let timestamps: BigUint64Array | undefined;
    if (query) {
      await query.read.mapAsync(MapMode.READ);
      timestamps = new BigUint64Array(query.read.getMappedRange().slice(0));
      query.read.unmap();
      query.set.destroy();
      query.resolve.destroy();
      query.read.destroy();
    }

    const region = (name: OutputRegion['name'], b: number) => {
      const r = this.#outputs.find((o) => o.name === name)!;
      return data.subarray(r.stagingOffset + b * r.perBatch, r.stagingOffset + (b + 1) * r.perBatch);
    };
    const crop = (plane: Float32Array, input: NetInput) => {
      const out = new Float32Array(input.xSize * input.ySize);
      for (let y = 0; y < input.ySize; y++) out.set(plane.subarray(y * xSize, y * xSize + input.xSize), y * input.xSize);
      return out;
    };
    const outputs = inputs.map((input, b) => {
      const policyAll = region('policy', b);
      const policy: Float32Array[] = [];
      for (let c = 0; c < model.policyHead.policyOutChannels; c++) policy.push(crop(policyAll.subarray(c * area, (c + 1) * area), input));
      return {
        xSize: input.xSize,
        ySize: input.ySize,
        policy,
        pass: region('pass', b).slice(),
        value: region('value', b).slice(),
        scoreValue: region('scoreValue', b).slice(),
        ownership: crop(region('ownership', b), input),
      };
    });
    const tDone = performance.now();
    this.#lastCallTiming = {
      batch: n,
      packMs: tPacked - t0,
      writeMs: tWritten - tPacked,
      encodeMs: tEncoded - tWritten,
      submitMs: tSubmitted - tEncoded,
      waitMs: tMapped - tSubmitted,
      readMs: tRead - tMapped,
      unpackMs: tDone - tRead,
      totalMs: tDone - t0,
    };
    if (traceTs && this.#trace) {
      this.#trace.push({
        ...this.#lastCallTiming,
        startMs: t0,
        submittedMs: tSubmitted,
        mappedMs: tMapped,
        doneMs: tDone,
        gpuBeginNs: Number(traceTs[0]!),
        gpuEndNs: Number(traceTs[1]!),
      });
    }
    return { outputs, ...(timestamps ? { timestamps } : {}) };
  }

  /** Free the network's GPU buffers. The device is left alone. */
  destroy(): void {
    this.#destroyed = true;
    for (const q of this.#traceQueries.values()) q.set.destroy();
    this.#traceQueries.clear();
    for (const b of this.#owned) b.destroy();
    this.#owned.length = 0;
  }
}

/** Floats per position in the global input buffer: the global inputs, then the metadata encoder's second hidden layer. */
function globalStride(model: ModelDesc): number {
  const encoder = model.trunk.sgfMetadataEncoder;
  return model.numInputGlobalChannels + (encoder ? encoder.mul2.outChannels : 0);
}

function concatFloat32(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
}
