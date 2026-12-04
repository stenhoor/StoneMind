// What a network call costs apart from the GPU's own work (the small-batch tuning plan, step 1): calls shaped like
// GpuNetwork's (writes, one compute pass, a copy to a readback buffer, submit, mapAsync), with shaders that do almost
// nothing or a set amount of work, each awaited before the next as a one-thread search makes them. For each case: the
// call's wall time, the compute pass's time on the GPU's clock, and their difference. Also how long the page waits for
// a timer of zero and for a message, the two ways of putting work after the current task.

const median = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const stats = (xs) => ({ median: +median(xs).toFixed(3), mean: +mean(xs).toFixed(3), min: +Math.min(...xs).toFixed(3), max: +Math.max(...xs).toFixed(3) });

// One thread per workgroup; `iterations` rounds of arithmetic on one element (read at run time, so it isn't folded away).
const SHADER = `
struct P { iterations: u32 }
@group(0) @binding(0) var<uniform> p: P;
@group(0) @binding(1) var<storage, read_write> data: array<f32>;
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id: vec3u) {
  var x = data[id.x];
  for (var i = 0u; i < p.iterations; i++) { x = x * 1.0000001 + 0.5; }
  data[id.x] = x;
}`;

/**
 * @param runs Calls timed for each case (after 20 not timed).
 * @param workMs GPU work, in ms, the cases with work aim for (found by doubling the shader's rounds).
 */
export async function runLatencyProbe({ runs = 200, workMs = [5, 10] } = {}) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  const device = await adapter.requestDevice({ requiredFeatures: ['timestamp-query'] });
  const report = { kind: 'latency-probe', userAgent: navigator.userAgent, date: new Date().toISOString(), adapter: { vendor: adapter.info.vendor, architecture: adapter.info.architecture }, runs, cases: [] };

  const module = device.createShaderModule({ code: SHADER });
  const pipeline = await device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const params = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const data = device.createBuffer({ size: 4096, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
  const bindGroup = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: params } }, { binding: 1, resource: { buffer: data } }] });
  // A network call's inputs and outputs on a 19 × 19 board: 22 planes in, about 6 planes and a few numbers out.
  const input = device.createBuffer({ size: 22 * 361 * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  const inputData = new Float32Array(22 * 361);
  const staging = device.createBuffer({ size: 4096 + 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const query = device.createQuerySet({ type: 'timestamp', count: 2 });
  const resolve = device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });

  /** One call: `dispatches` dispatches in one pass (none: no pass), then the copy, submit and mapAsync. */
  const call = async ({ dispatches, iterations, writes, wait = 'map' }) => {
    const t0 = performance.now();
    device.queue.writeBuffer(params, 0, new Uint32Array([iterations, 0, 0, 0]));
    if (writes) for (let i = 0; i < 3; i++) device.queue.writeBuffer(input, 0, inputData);
    const encoder = device.createCommandEncoder();
    if (dispatches > 0) {
      const pass = encoder.beginComputePass({ timestampWrites: { querySet: query, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } });
      for (let i = 0; i < dispatches; i++) {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.dispatchWorkgroups(1);
      }
      pass.end();
      encoder.resolveQuerySet(query, 0, 2, resolve, 0);
      encoder.copyBufferToBuffer(resolve, 0, staging, 4096, 16);
    }
    encoder.copyBufferToBuffer(data, 0, staging, 0, 4096);
    device.queue.submit([encoder.finish()]);
    const tSubmitted = performance.now();
    if (wait === 'done-then-map') await device.queue.onSubmittedWorkDone();
    const tDone = performance.now();
    await staging.mapAsync(GPUMapMode.READ);
    const tMapped = performance.now();
    const ts = new BigUint64Array(staging.getMappedRange(4096, 16).slice(0));
    staging.unmap();
    return { wallMs: tMapped - t0, toSubmitMs: tSubmitted - t0, doneMs: tDone - tSubmitted, gpuMs: dispatches > 0 ? Number(ts[1] - ts[0]) / 1e6 : 0 };
  };
  const measure = async (name, options) => {
    for (let i = 0; i < 20; i++) await call(options);
    const all = [];
    for (let i = 0; i < runs; i++) all.push(await call(options));
    const row = {
      name, ...options,
      wallMs: stats(all.map((c) => c.wallMs)),
      toSubmitMs: stats(all.map((c) => c.toSubmitMs)),
      gpuPassMs: stats(all.map((c) => c.gpuMs)),
      wallLessGpuMs: stats(all.map((c) => c.wallMs - c.gpuMs)),
      ...(options.wait === 'done-then-map' ? { submittedWorkDoneMs: stats(all.map((c) => c.doneMs)) } : {}),
    };
    report.cases.push(row);
    return row;
  };

  await measure('no pass: copy, submit, map', { dispatches: 0, iterations: 1, writes: false });
  await measure('1 dispatch of almost no work', { dispatches: 1, iterations: 1, writes: false });
  await measure('338 dispatches of almost no work', { dispatches: 338, iterations: 1, writes: false });
  await measure('338 dispatches of almost no work, with the input writes', { dispatches: 338, iterations: 1, writes: true });
  await measure('338 dispatches, waiting for onSubmittedWorkDone before the map', { dispatches: 338, iterations: 1, writes: true, wait: 'done-then-map' });
  // Work of a set length: double the rounds until 338 dispatches take about the time asked for.
  for (const target of workMs) {
    let iterations = 1024;
    for (;;) {
      const tries = [];
      for (let i = 0; i < 5; i++) tries.push((await call({ dispatches: 338, iterations, writes: true })).gpuMs);
      const got = median(tries);
      if (got >= target || iterations > 1 << 28) break;
      iterations = Math.ceil(iterations * Math.min(2, Math.max(1.1, target / Math.max(got, 0.01))));
    }
    await measure(`338 dispatches of about ${target} ms of work in all`, { dispatches: 338, iterations, writes: true });
    await measure(`1 dispatch of the same work as one of those`, { dispatches: 1, iterations, writes: true });
  }

  // The page's own waits, with nothing else to do: a timer of zero, and a message to itself.
  const timer = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    timer.push(performance.now() - t0);
  }
  const channel = new MessageChannel();
  const message = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    await new Promise((r) => {
      channel.port1.onmessage = r;
      channel.port2.postMessage(0);
    });
    message.push(performance.now() - t0);
  }
  channel.port1.close();
  // A timer of zero set after a GPU call returns, as the search's next request is (SharedEvaluator).
  const timerAfterCall = [];
  for (let i = 0; i < runs; i++) {
    await call({ dispatches: 1, iterations: 1, writes: false });
    const t0 = performance.now();
    await new Promise((r) => setTimeout(r, 0));
    timerAfterCall.push(performance.now() - t0);
  }
  report.page = { timerOfZeroMs: stats(timer), messageMs: stats(message), timerOfZeroAfterACallMs: stats(timerAfterCall) };
  device.destroy();
  report.ok = true;
  return report;
}
