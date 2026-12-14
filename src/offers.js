import { solve, problem, total } from "./solver.js";
import { materials } from "./data.js";
// Each published stock agent runs this function against its own inventory.
export function quote(sheetList, requests) {
  if (
    !Array.isArray(requests) ||
    requests.length < 1 ||
    requests.length > 8 ||
    sheetList.length > 150
  )
    throw Error("Invalid workshop brief");
  return requests.flatMap((req, index) => {
    if (
      !Array.isArray(req.parts) ||
      problem(req) ||
      total(req) > 50 ||
      !materials.includes(req.material) ||
      ![6, 9, 12, 18].includes(req.thickness) ||
      req.margin !== 0 ||
      req.rotate !== true
    )
      throw Error("Check quote inputs");
    const plan = solve(req, sheetList);
    return plan.missing.length ? [] : [{ index, plan }];
  });
}
