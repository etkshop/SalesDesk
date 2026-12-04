// Ограничитель параллелизма с очередью на ключ.
// createLimiter(max) → run(key, fn): не более max одновременных задач на один key,
// остальные ждут в очереди. Ошибка задачи не ломает очередь для других.
function createLimiter(max) {
  const states = new Map();
  return function run(key, fn) {
    let state = states.get(key);
    if (!state) {
      state = { active: 0, queue: [] };
      states.set(key, state);
    }
    const pump = () => {
      if (state.queue.length && state.active < max) state.queue.shift()();
    };
    return new Promise((resolve, reject) => {
      const start = () => {
        state.active++;
        Promise.resolve()
          .then(() => fn())
          .then(
            (value) => { state.active--; pump(); resolve(value); },
            (error) => { state.active--; pump(); reject(error); }
          );
      };
      if (state.active < max) start();
      else state.queue.push(start);
    });
  };
}

module.exports = createLimiter;
