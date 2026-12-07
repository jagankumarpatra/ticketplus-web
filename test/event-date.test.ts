import { expect, it } from "vitest";
import { earliestEventDate } from "../src/event-date";

it("starts the date picker tomorrow, including across a year boundary", () => {
  expect(earliestEventDate(new Date(2030, 11, 31, 23, 45))).toBe("2031-01-01T00:00");
  expect(earliestEventDate(new Date(2032, 1, 28, 12, 0))).toBe("2032-02-29T00:00");
});
