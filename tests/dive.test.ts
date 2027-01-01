import { describe, expect, it } from "vitest";
import { depthRange } from "@/lib/site/depth";
import { pickDetails } from "@/lib/site/forms";

describe("dive websites", () => {
  it("reads the depths people actually type", () => {
    expect(depthRange("5–18 m")).toEqual([5, 18]);
    expect(depthRange("18 m")).toEqual([0, 18]);
    expect(depthRange("30 to 12 metres")).toEqual([12, 30]);
    expect(depthRange("Shallow")).toBeNull();
    expect(depthRange("")).toBeNull();
  });
  it("keeps chosen trips in the enquiry and drops unknown fields", () => {
    expect(pickDetails("dive_trip", { picks: "Sandbank day, First dive", people: "2", other: "x" })).toEqual({ "What they chose": "Sandbank day, First dive", People: "2" });
  });
});
