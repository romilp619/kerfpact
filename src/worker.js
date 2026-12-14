import { solve, alternative } from "./solver.js";
self.onmessage = ({ data: { p, inventory } }) => {
  try {
    const plan = solve(p, inventory);
    postMessage({
      plan,
      alt: plan.missing.length ? alternative(p, inventory) : null,
    });
  } catch (e) {
    postMessage({ error: e.message });
  }
};
