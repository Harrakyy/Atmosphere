import { describe, expect, it } from "vitest";
import { barPos, hhmm, wibMins } from "@/lib/timeline";

describe("garis waktu ketersediaan", () => {
  it("mengubah waktu ISO ke menit WIB", () => {
    expect(wibMins("2027-01-02T03:00:00.000Z")).toBe(10 * 60);
    expect(wibMins("2027-01-02T17:30:00.000Z")).toBe(30); // 00.30 WIB hari berikutnya
  });

  it("menempatkan rentang di dalam jam buka", () => {
    expect(barPos(hhmm("10:00"), hhmm("12:00"))).toEqual({ left: "0%", width: `${(120 / 720) * 100}%` });
    expect(barPos(hhmm("21:00"), hhmm("23:00"))).toEqual({ left: `${(660 / 720) * 100}%`, width: `${(60 / 720) * 100}%` });
  });

  it("memotong rentang di luar jam buka dan blokir sehari penuh", () => {
    expect(barPos(hhmm("08:00"), hhmm("09:30")).width).toBe("0%");
    expect(barPos(0, 0)).toEqual({ left: "0%", width: "100%" });
    expect(barPos(0, 0, true)).toEqual({ left: "0%", width: "100%" });
  });
});
