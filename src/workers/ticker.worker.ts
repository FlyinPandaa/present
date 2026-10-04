/// <reference lib="webworker" />

const workerScope = self as DedicatedWorkerGlobalScope;
const intervalId = workerScope.setInterval(() => {
  workerScope.postMessage(Date.now());
}, 1_000);

workerScope.postMessage(Date.now());

workerScope.addEventListener("close", () => {
  workerScope.clearInterval(intervalId);
});

export {};
